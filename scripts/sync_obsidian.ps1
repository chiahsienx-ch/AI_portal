<#
.SYNOPSIS
  READY-TO-USE Windows PowerShell Obsidian Vault Scanner (with [[wikilinks]] & atomic write).
#>

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "common_io.ps1")
$RootDir = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $RootDir "config\portal.config.json"
$OutPath = Join-Path $RootDir "data\obsidian.json"

$Config = Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
$VaultPath = $Config.obsidian.vaultPath
$VaultName = if ($Config.obsidian.vaultName) { $Config.obsidian.vaultName } else { Split-Path -Leaf $VaultPath }
$MaxNotes = if ($Config.obsidian.maxNotes) { [int]$Config.obsidian.maxNotes } else { 40 }
$ExcludeFolders = @($Config.obsidian.excludeFolders)
$ThreadKeywords = $Config.obsidian.threadKeywords

if (-not $VaultPath -or -not (Test-Path $VaultPath)) {
  Write-Host "[OBSIDIAN] Vault path not found ($VaultPath). Keeping existing data/obsidian.json." -ForegroundColor Yellow
  exit 0
}

$VaultFull = [System.IO.Path]::GetFullPath($VaultPath).TrimEnd("\")
$AllFiles = Get-ChildItem -Path $VaultFull -Filter "*.md" -Recurse -File | Where-Object {
  $Rel = $_.FullName.Substring($VaultFull.Length).TrimStart("\")
  $Skip = $false
  foreach ($Ex in $ExcludeFolders) {
    if ($Rel -like "$Ex\*" -or $Rel -like "*\$Ex\*") { $Skip = $true; break }
  }
  -not $Skip
}

$TotalNotes = $AllFiles.Count
$TodayStart = (Get-Date).Date
$UpdatedToday = ($AllFiles | Where-Object { $_.LastWriteTime -ge $TodayStart }).Count
$SelectedFiles = $AllFiles | Sort-Object LastWriteTime -Descending | Select-Object -First $MaxNotes

$Items = @()
$OpenTaskTotal = 0

foreach ($File in $SelectedFiles) {
  try { $Raw = Get-Content -Path $File.FullName -Raw -Encoding UTF8 } catch { continue }
  if ($null -eq $Raw) { $Raw = "" }
  $Lines = $Raw -split "`r?`n"

  $RelPath = $File.FullName.Substring($VaultFull.Length).TrimStart("\") -replace "\\", "/"
  $Folder = Split-Path -Parent $RelPath
  if (-not $Folder) { $Folder = "Root" } else { $Folder = $Folder -replace "\\", "/" }

  $Title = [System.IO.Path]::GetFileNameWithoutExtension($File.Name)
  foreach ($Line in $Lines) {
    if ($Line -match '^\s*#\s+(.+)$') { $Title = $Matches[1].Trim(); break }
  }

  $BodyText = $Raw -replace '(?s)^---\r?\n.*?\r?\n---\r?\n?', ''
  $PlainLines = ($BodyText -split "`r?`n") | Where-Object { $_.Trim() -ne "" -and $_ -notmatch '^\s*#' }
  $Summary = (($PlainLines | Select-Object -First 2) -join " ").Trim()
  if ($Summary.Length -gt 160) { $Summary = $Summary.Substring(0, 160) + "..." }
  if (-not $Summary) { $Summary = "（無文字摘要）" }

  $Excerpt = $BodyText.Trim()
  if ($Excerpt.Length -gt 1200) { $Excerpt = $Excerpt.Substring(0, 1200) + "`n..." }

  $TagSet = New-Object System.Collections.Generic.HashSet[string]
  foreach ($M in [regex]::Matches($Raw, '(?<!\w)#([\w\-/\p{IsCJKUnifiedIdeographs}]+)')) { [void]$TagSet.Add($M.Groups[1].Value) }
  $Tags = @($TagSet | Select-Object -First 6)

  $WikiSet = New-Object System.Collections.Generic.HashSet[string]
  foreach ($WM in [regex]::Matches($Raw, '\[\[([^\]\|#]+)(?:#[^\]\|]+)?(?:\|[^\]]+)?\]\]')) {
    $Target = $WM.Groups[1].Value.Trim()
    if ($Target) { [void]$WikiSet.Add($Target) }
  }
  $WikiLinks = @($WikiSet | Select-Object -First 12)

  $Tasks = @()
  foreach ($Line in $Lines) {
    if ($Line -match '^\s*[-*]\s+\[([ xX])\]\s+(.+)$') {
      $Done = ($Matches[1] -ne ' ')
      if (-not $Done) { $OpenTaskTotal++ }
      $Tasks += [ordered]@{ text = $Matches[2].Trim(); done = $Done }
      if ($Tasks.Count -ge 10) { break }
    }
  }

  $MatchedThread = ""
  $SearchBlob = ($Title + " " + $RelPath + " " + ($Tags -join " ") + " " + $Summary).ToLowerInvariant()
  if ($ThreadKeywords) {
    foreach ($Prop in $ThreadKeywords.PSObject.Properties) {
      foreach ($Kw in $Prop.Value) {
        if ($SearchBlob.Contains(([string]$Kw).ToLowerInvariant())) { $MatchedThread = $Prop.Name; break }
      }
      if ($MatchedThread) { break }
    }
  }

  $Sha = [System.Security.Cryptography.SHA256]::Create()
  $HashBytes = $Sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($RelPath))
  $ShortHash = ([BitConverter]::ToString($HashBytes) -replace "-", "").Substring(0, 8).ToLower()
  $ObsUrl = "obsidian://open?vault=$([System.Uri]::EscapeDataString($VaultName))&file=$([System.Uri]::EscapeDataString(($RelPath -replace '\.md$', '')))"

  $Items += [ordered]@{
    id        = "obs-$ShortHash"
    title     = $Title
    folder    = $Folder
    updatedAt = $File.LastWriteTime.ToString("o")
    summary   = $Summary
    content   = $Excerpt
    tags      = $Tags
    wikiLinks = $WikiLinks
    thread    = $MatchedThread
    pinned    = ($Tags -contains "pinned" -or $Tags -contains "置頂")
    tasks     = $Tasks
    url       = $ObsUrl
  }
}

$Payload = [ordered]@{
  source    = "obsidian"
  updatedAt = (Get-Date).ToString("o")
  status    = "ok"
  vaultName = $VaultName
  stats     = [ordered]@{ totalNotes = $TotalNotes; openTasks = $OpenTaskTotal; updatedToday = $UpdatedToday }
  items     = $Items
}

Write-Utf8Atomic -TargetPath $OutPath -Content ($Payload | ConvertTo-Json -Depth 8)
Write-Host "[OBSIDIAN] Synced $($Items.Count) notes (total: $TotalNotes, open tasks: $OpenTaskTotal)" -ForegroundColor Green
