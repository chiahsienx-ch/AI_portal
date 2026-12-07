<#
.SYNOPSIS
  Runs all enabled adapters sequentially with fault isolation,
  then atomically updates data/meta.json.
#>

$ErrorActionPreference = "Continue"
. (Join-Path $PSScriptRoot "common_io.ps1")
$RootDir = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $RootDir "config\portal.config.json"
$MetaPath = Join-Path $RootDir "data\meta.json"

if (-not (Test-Path $ConfigPath)) {
  Write-Host "[ERROR] Missing config/portal.config.json" -ForegroundColor Red
  exit 1
}

$Config = Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json

if ($Config.obsidian -and $Config.obsidian.enabled) {
  $S = Join-Path $PSScriptRoot "sync_obsidian.ps1"
  if (Test-Path $S) { try { & $S } catch { Write-Host "[OBSIDIAN ERROR] $($_.Exception.Message)" -ForegroundColor Red } }
}

if ($Config.email -and $Config.email.enabled -and $Config.email.adapter) {
  $S = Join-Path $RootDir $Config.email.adapter
  if (Test-Path $S) { try { & $S } catch { Write-Host "[EMAIL ERROR] $($_.Exception.Message)" -ForegroundColor Red } }
}

if ($Config.teams -and $Config.teams.enabled -and $Config.teams.adapter) {
  $S = Join-Path $RootDir $Config.teams.adapter
  if (Test-Path $S) { try { & $S } catch { Write-Host "[TEAMS ERROR] $($_.Exception.Message)" -ForegroundColor Red } }
}

if ($Config.dropInbox -and $Config.dropInbox.enabled) {
  $S = Join-Path $PSScriptRoot "sync_drop_inbox.ps1"
  if (Test-Path $S) { try { & $S } catch { Write-Host "[DROP INBOX ERROR] $($_.Exception.Message)" -ForegroundColor Yellow } }
}

if ($Config.aiBrain -and $Config.aiBrain.enabled) {
  $S = Join-Path $PSScriptRoot "sync_ai_brain.ps1"
  if (Test-Path $S) { try { & $S } catch { Write-Host "[AI BRAIN ERROR] $($_.Exception.Message)" -ForegroundColor Yellow } }
}

if (Test-Path $MetaPath) {
  try {
    $Meta = Get-Content -Path $MetaPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $Meta.lastFullSync = (Get-Date).ToString("o")
    Write-Utf8Atomic -TargetPath $MetaPath -Content ($Meta | ConvertTo-Json -Depth 10)
  } catch {
    Write-Host "[META WARN] $($_.Exception.Message)" -ForegroundColor Yellow
  }
}
