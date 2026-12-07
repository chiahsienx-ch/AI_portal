<#
.SYNOPSIS
  TEAMS ADAPTER SKELETON FOR WINDOWS (Local AI edits ONLY the marked zone).
#>

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "common_io.ps1")
$RootDir = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $RootDir "config\portal.config.json"
$OutPath = Join-Path $RootDir "data\teams.json"
$Config = Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json

$MaxItems = if ($Config.teams.maxItems) { [int]$Config.teams.maxItems } else { 20 }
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
# Choose ONE mode: "json_drop" | "http_api"
# ==============================================================================

$Mode = "json_drop"
$DropFile = Join-Path $RootDir "data\teams_raw.json"
$ApiEndpoint = "http://127.0.0.1:9000/api/teams/recent"
$Items = @()

if ($Mode -eq "json_drop" -and (Test-Path $DropFile)) {
  $RawList = Get-Content -Path $DropFile -Raw -Encoding UTF8 | ConvertFrom-Json
  $Idx = 0
  foreach ($Row in ($RawList | Select-Object -First $MaxItems)) {
    $Idx++
    $Summary = [string]$Row.summary
    $Channel = if ($Row.channel) { [string]$Row.channel } else { "General" }
    $Items += [ordered]@{
      id = if ($Row.id) { [string]$Row.id } else { "teams-$Idx" }
      channel = $Channel; sender = if ($Row.sender) { [string]$Row.sender } else { "Unknown" }
      timestamp = if ($Row.timestamp) { [string]$Row.timestamp } else { (Get-Date).ToString("o") }
      mentionedMe = [bool]$Row.mentionedMe; summary = $Summary
      tags = if ($Row.tags) { @($Row.tags) } else { @("Teams") }
      thread = if ($Row.thread) { [string]$Row.thread } else { (Match-Thread "$Channel $Summary") }
      url = if ($Row.url) { [string]$Row.url } else { "https://teams.microsoft.com/" }
    }
  }
}
elseif ($Mode -eq "http_api") {
  $Resp = Invoke-RestMethod -Uri $ApiEndpoint -Method Get -TimeoutSec 10
  $Idx = 0
  foreach ($Row in ($Resp | Select-Object -First $MaxItems)) {
    $Idx++
    $Summary = [string]$Row.summary
    $Items += [ordered]@{
      id = if ($Row.id) { [string]$Row.id } else { "teams-$Idx" }
      channel = [string]$Row.channel; sender = [string]$Row.sender; timestamp = [string]$Row.timestamp
      mentionedMe = [bool]$Row.mentionedMe; summary = $Summary; tags = @("Teams")
      thread = (Match-Thread "$($Row.channel) $Summary")
      url = if ($Row.url) { [string]$Row.url } else { "https://teams.microsoft.com/" }
    }
  }
} else {
  Write-Host "[TEAMS] Source not configured yet. Keeping existing data/teams.json." -ForegroundColor Yellow
  exit 0
}

# ==============================================================================
# === LOCAL AI EDIT ZONE END ===================================================
# ==============================================================================

$UnreadMentions = ($Items | Where-Object { $_.mentionedMe -eq $true }).Count
$Payload = [ordered]@{
  source = "teams"; updatedAt = (Get-Date).ToString("o"); status = "ok"
  unreadMentions = $UnreadMentions; items = $Items
}
Write-Utf8Atomic -TargetPath $OutPath -Content ($Payload | ConvertTo-Json -Depth 8)
Write-Host "[TEAMS] Synced $($Items.Count) items (mentions: $UnreadMentions)" -ForegroundColor Green
