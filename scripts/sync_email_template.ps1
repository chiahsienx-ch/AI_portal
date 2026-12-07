<#
.SYNOPSIS
  EMAIL ADAPTER SKELETON FOR WINDOWS (Local AI edits ONLY the marked zone).
#>

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "common_io.ps1")
$RootDir = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $RootDir "config\portal.config.json"
$OutPath = Join-Path $RootDir "data\email.json"
$Config = Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json

$MaxItems = if ($Config.email.maxItems) { [int]$Config.email.maxItems } else { 20 }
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

# ==============================================================================
# === LOCAL AI EDIT ZONE START =================================================
# Choose ONE mode: "outlook_com" | "json_drop"
# DO NOT change the final $Payload schema keys below.
# ==============================================================================

$Mode = "outlook_com"
$DropFile = Join-Path $RootDir "data\inbox_raw.json"
$Items = @()

if ($Mode -eq "outlook_com") {
  $Outlook = New-Object -ComObject Outlook.Application
  $Inbox = $Outlook.GetNamespace("MAPI").GetDefaultFolder(6)
  $Messages = $Inbox.Items
  $Messages.Sort("[ReceivedTime]", $true)

  $Count = 0
  foreach ($Mail in $Messages) {
    if ($Count -ge $MaxItems) { break }
    if ($Mail.MessageClass -notlike "IPM.Note*") { continue }
    $Subj = [string]$Mail.Subject
    $Sender = if ($Mail.SenderName) { "$($Mail.SenderName) <$($Mail.SenderEmailAddress)>" } else { [string]$Mail.SenderEmailAddress }
    $BodyRaw = ([string]$Mail.Body).Trim()
    $Summary = ($BodyRaw -replace "\s+", " ")
    if ($Summary.Length -gt 160) { $Summary = $Summary.Substring(0, 160) + "..." }
    $Excerpt = if ($BodyRaw.Length -gt 1000) { $BodyRaw.Substring(0, 1000) + "..." } else { $BodyRaw }
    $Priority = switch ($Mail.Importance) { 2 { "high" } 0 { "low" } default { "normal" } }

    $Items += [ordered]@{
      id = "mail-$($Count + 1)"; subject = $Subj; sender = $Sender
      receivedAt = $Mail.ReceivedTime.ToString("o"); unread = [bool]$Mail.UnRead; priority = $Priority
      actionRequired = ([bool]$Mail.FlagStatus -or $Priority -eq "high" -or $Subj -match "Action|確認|回覆|核准")
      summary = $Summary; body = $Excerpt; tags = @("Outlook")
      thread = (Match-Thread "$Subj $Summary"); url = "https://outlook.office.com/mail/"
    }
    $Count++
  }
}
elseif ($Mode -eq "json_drop" -and (Test-Path $DropFile)) {
  $RawList = Get-Content -Path $DropFile -Raw -Encoding UTF8 | ConvertFrom-Json
  $Idx = 0
  foreach ($Row in ($RawList | Select-Object -First $MaxItems)) {
    $Idx++
    $Subj = [string]$Row.subject; $Summary = [string]$Row.summary
    $Items += [ordered]@{
      id = if ($Row.id) { [string]$Row.id } else { "mail-$Idx" }
      subject = $Subj; sender = [string]$Row.sender
      receivedAt = if ($Row.receivedAt) { [string]$Row.receivedAt } else { (Get-Date).ToString("o") }
      unread = [bool]$Row.unread; priority = if ($Row.priority) { [string]$Row.priority } else { "normal" }
      actionRequired = [bool]$Row.actionRequired; summary = $Summary
      body = if ($Row.body) { [string]$Row.body } else { $Summary }
      tags = if ($Row.tags) { @($Row.tags) } else { @("Email") }
      thread = if ($Row.thread) { [string]$Row.thread } else { (Match-Thread "$Subj $Summary") }
      url = if ($Row.url) { [string]$Row.url } else { "https://outlook.office.com/mail/" }
    }
  }
}

# ==============================================================================
# === LOCAL AI EDIT ZONE END ===================================================
# ==============================================================================

$UnreadCount = ($Items | Where-Object { $_.unread -eq $true }).Count
$Payload = [ordered]@{
  source = "email"; updatedAt = (Get-Date).ToString("o"); status = "ok"
  unreadCount = $UnreadCount; items = $Items
}
Write-Utf8Atomic -TargetPath $OutPath -Content ($Payload | ConvertTo-Json -Depth 8)
Write-Host "[EMAIL] Synced $($Items.Count) items (unread: $UnreadCount)" -ForegroundColor Green
