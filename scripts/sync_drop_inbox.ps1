<#
.SYNOPSIS
  Universal Drop-Folder Ingestion Parser (No API / No COM required!).
  Scans inbox_drop/email/ and inbox_drop/teams/ for .json, .eml, .txt, .md, .csv.
#>

$ErrorActionPreference = "Continue"
. (Join-Path $PSScriptRoot "common_io.ps1")
$RootDir = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $RootDir "config\portal.config.json"
$DataDir = Join-Path $RootDir "data"

$Config = Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not ($Config.dropInbox -and $Config.dropInbox.enabled)) { exit 0 }

$ThreadKeywords = $Config.obsidian.threadKeywords

function Match-Thread([string]$Text) {
  if (-not $ThreadKeywords -or -not $Text) { return "" }
  $Lower = $Text.ToLowerInvariant()
  foreach ($Prop in $ThreadKeywords.PSObject.Properties) {
    foreach ($Kw in $Prop.Value) {
      if ($Lower.Contains(([string]$Kw).ToLowerInvariant())) { return $Prop.Name }
    }
  }
  return ""
}

function Parse-EmlFile([System.IO.FileInfo]$File) {
  $Raw = Get-Content -Path $File.FullName -Raw -Encoding UTF8
  $Subject = [System.IO.Path]::GetFileNameWithoutExtension($File.Name)
  $Sender = "Unknown Sender"
  $DateStr = $File.LastWriteTime.ToString("o")

  if ($Raw -match '(?mi)^Subject:\s*(.+)$') { $Subject = $Matches[1].Trim() }
  if ($Raw -match '(?mi)^From:\s*(.+)$') { $Sender = $Matches[1].Trim() }
  if ($Raw -match '(?mi)^Date:\s*(.+)$') { try { $DateStr = ([datetime]$Matches[1].Trim()).ToString("o") } catch {} }

  $Parts = $Raw -split "(`r?`n){2}", 2
  $Body = if ($Parts.Count -gt 1) { $Parts[1].Trim() } else { $Raw.Trim() }
  $Summary = ($Body -replace "\s+", " ")
  if ($Summary.Length -gt 160) { $Summary = $Summary.Substring(0, 160) + "..." }
  if ($Body.Length -gt 1200) { $Body = $Body.Substring(0, 1200) + "..." }

  return [ordered]@{
    id             = "drop-mail-" + $File.BaseName
    subject        = $Subject
    sender         = $Sender
    receivedAt     = $DateStr
    unread         = $true
    priority       = if ($Subject -match "Urgent|Action|緊急|確認|核准") { "high" } else { "normal" }
    actionRequired = ($Subject -match "Action|確認|回覆|核准|簽核")
    summary        = $Summary
    body           = $Body
    tags           = @("Email", "DropInbox")
    thread         = (Match-Thread "$Subject $Summary")
    url            = "https://outlook.office.com/mail/"
  }
}

$EmailDropDir = if ([System.IO.Path]::IsPathRooted($Config.dropInbox.emailDir)) { $Config.dropInbox.emailDir } else { Join-Path $RootDir $Config.dropInbox.emailDir }
if (Test-Path $EmailDropDir) {
  $EmailFiles = Get-ChildItem -Path $EmailDropDir -File | Where-Object { $_.Extension -in @(".json", ".eml", ".txt", ".md", ".csv") } | Sort-Object LastWriteTime -Descending
  if ($EmailFiles.Count -gt 0) {
    $Items = @()
    foreach ($F in ($EmailFiles | Select-Object -First 25)) {
      try {
        if ($F.Extension -eq ".eml") {
          $Items += Parse-EmlFile $F
        } elseif ($F.Extension -eq ".json") {
          $Parsed = Get-Content -Path $F.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
          $List = if ($Parsed -is [System.Array]) { $Parsed } else { @($Parsed) }
          foreach ($Row in $List) {
            $Subj = if ($Row.subject) { [string]$Row.subject } else { $F.BaseName }
            $Sum = if ($Row.summary) { [string]$Row.summary } elseif ($Row.body) { ([string]$Row.body).Substring(0, [Math]::Min(160, ([string]$Row.body).Length)) } else { "" }
            $Items += [ordered]@{
              id             = if ($Row.id) { [string]$Row.id } else { "drop-mail-$($Items.Count + 1)" }
              subject        = $Subj
              sender         = if ($Row.sender) { [string]$Row.sender } else { "PowerAutomate" }
              receivedAt     = if ($Row.receivedAt) { [string]$Row.receivedAt } else { $F.LastWriteTime.ToString("o") }
              unread         = if ($null -ne $Row.unread) { [bool]$Row.unread } else { $true }
              priority       = if ($Row.priority) { [string]$Row.priority } else { "normal" }
              actionRequired = [bool]$Row.actionRequired
              summary        = $Sum
              body           = if ($Row.body) { [string]$Row.body } else { $Sum }
              tags           = if ($Row.tags) { @($Row.tags) } else { @("Email", "DropInbox") }
              thread         = if ($Row.thread) { [string]$Row.thread } else { (Match-Thread "$Subj $Sum") }
              url            = if ($Row.url) { [string]$Row.url } else { "https://outlook.office.com/mail/" }
            }
          }
        } elseif ($F.Extension -eq ".csv") {
          foreach ($Row in (Import-Csv -Path $F.FullName -Encoding UTF8 | Select-Object -First 20)) {
            $Subj = if ($Row.Subject) { $Row.Subject } else { "匯入信件" }
            $Sum = if ($Row.Body) { ($Row.Body -replace "\s+", " ") } else { "" }
            if ($Sum.Length -gt 160) { $Sum = $Sum.Substring(0, 160) + "..." }
            $Items += [ordered]@{
              id = "csv-mail-$($Items.Count + 1)"; subject = $Subj
              sender = if ($Row.From) { $Row.From } else { "CSV Import" }
              receivedAt = $F.LastWriteTime.ToString("o"); unread = $true; priority = "normal"
              actionRequired = ($Subj -match "Action|確認|回覆"); summary = $Sum; body = $Sum
              tags = @("Email", "CSV"); thread = (Match-Thread "$Subj $Sum"); url = "https://outlook.office.com/mail/"
            }
          }
        } else {
          $Text = (Get-Content -Path $F.FullName -Raw -Encoding UTF8).Trim()
          $Lines = $Text -split "`r?`n"
          $Subj = if ($Lines.Count -gt 0 -and $Lines[0].Trim()) { $Lines[0].Trim() } else { $F.BaseName }
          $Sum = ($Text -replace "\s+", " ")
          if ($Sum.Length -gt 160) { $Sum = $Sum.Substring(0, 160) + "..." }
          $Items += [ordered]@{
            id = "txt-mail-" + $F.BaseName; subject = $Subj; sender = "Drop Text ($($F.Name))"
            receivedAt = $F.LastWriteTime.ToString("o"); unread = $true; priority = "normal"
            actionRequired = ($Subj -match "Action|確認|回覆"); summary = $Sum; body = $Text
            tags = @("Email", "DropInbox"); thread = (Match-Thread "$Subj $Sum"); url = "https://outlook.office.com/mail/"
          }
        }
      } catch { Write-Host "[DROP EMAIL WARN] $($F.Name): $($_.Exception.Message)" -ForegroundColor Yellow }
    }
    if ($Items.Count -gt 0) {
      $Payload = [ordered]@{
        source = "email"; updatedAt = (Get-Date).ToString("o"); status = "ok"
        unreadCount = ($Items | Where-Object { $_.unread }).Count
        items = ($Items | Select-Object -First 25)
      }
      Write-Utf8Atomic -TargetPath (Join-Path $DataDir "email.json") -Content ($Payload | ConvertTo-Json -Depth 8)
      Write-Host "[DROP EMAIL] Parsed $($Items.Count) items" -ForegroundColor Green
    }
  }
}

$TeamsDropDir = if ([System.IO.Path]::IsPathRooted($Config.dropInbox.teamsDir)) { $Config.dropInbox.teamsDir } else { Join-Path $RootDir $Config.dropInbox.teamsDir }
if (Test-Path $TeamsDropDir) {
  $TeamsFiles = Get-ChildItem -Path $TeamsDropDir -File | Where-Object { $_.Extension -in @(".json", ".txt", ".md") } | Sort-Object LastWriteTime -Descending
  if ($TeamsFiles.Count -gt 0) {
    $TItems = @()
    foreach ($F in ($TeamsFiles | Select-Object -First 25)) {
      try {
        if ($F.Extension -eq ".json") {
          $Parsed = Get-Content -Path $F.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
          $List = if ($Parsed -is [System.Array]) { $Parsed } else { @($Parsed) }
          foreach ($Row in $List) {
            $Sum = [string]$Row.summary
            $Ch = if ($Row.channel) { [string]$Row.channel } else { "Teams Drop" }
            $TItems += [ordered]@{
              id = if ($Row.id) { [string]$Row.id } else { "drop-teams-$($TItems.Count + 1)" }
              channel = $Ch; sender = if ($Row.sender) { [string]$Row.sender } else { "Teams" }
              timestamp = if ($Row.timestamp) { [string]$Row.timestamp } else { $F.LastWriteTime.ToString("o") }
              mentionedMe = [bool]$Row.mentionedMe; summary = $Sum
              tags = if ($Row.tags) { @($Row.tags) } else { @("Teams", "DropInbox") }
              thread = if ($Row.thread) { [string]$Row.thread } else { (Match-Thread "$Ch $Sum") }
              url = if ($Row.url) { [string]$Row.url } else { "https://teams.microsoft.com/" }
            }
          }
        } else {
          $Text = (Get-Content -Path $F.FullName -Raw -Encoding UTF8).Trim()
          $Sum = ($Text -replace "\s+", " ")
          if ($Sum.Length -gt 200) { $Sum = $Sum.Substring(0, 200) + "..." }
          $TItems += [ordered]@{
            id = "txt-teams-" + $F.BaseName; channel = $F.BaseName; sender = "Teams Drop"
            timestamp = $F.LastWriteTime.ToString("o"); mentionedMe = ($Text -match "@")
            summary = $Sum; tags = @("Teams", "DropInbox"); thread = (Match-Thread $Sum); url = "https://teams.microsoft.com/"
          }
        }
      } catch { Write-Host "[DROP TEAMS WARN] $($F.Name): $($_.Exception.Message)" -ForegroundColor Yellow }
    }
    if ($TItems.Count -gt 0) {
      $Payload = [ordered]@{
        source = "teams"; updatedAt = (Get-Date).ToString("o"); status = "ok"
        unreadMentions = ($TItems | Where-Object { $_.mentionedMe }).Count
        items = ($TItems | Select-Object -First 25)
      }
      Write-Utf8Atomic -TargetPath (Join-Path $DataDir "teams.json") -Content ($Payload | ConvertTo-Json -Depth 8)
      Write-Host "[DROP TEAMS] Parsed $($TItems.Count) items" -ForegroundColor Green
    }
  }
}
