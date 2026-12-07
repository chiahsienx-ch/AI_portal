<#
.SYNOPSIS
  Append-only Markdown Writer for Company Obsidian Vault (DevLog & AI Insights).
#>

param(
  [ValidateSet("devlog", "ai")]
  [string]$Target = "devlog",
  [Parameter(Mandatory = $true)][string]$Title,
  [Parameter(Mandatory = $true)][string]$Details,
  [string]$Category = "DevLog",
  [string]$Thread = "ai-portal",
  [switch]$SkipResync
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $RootDir "config\portal.config.json"
$Config = Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json

$VaultPath = $Config.obsidian.vaultPath
if (-not $VaultPath -or -not (Test-Path $VaultPath)) {
  Write-Host "[OBSIDIAN WRITE] Vault path not found ($VaultPath)." -ForegroundColor Red
  exit 1
}

$RelFile = if ($Target -eq "ai") {
  if ($Config.obsidian.aiNotesFile) { $Config.obsidian.aiNotesFile } else { "AI_Portal_Insights.md" }
} else {
  if ($Config.obsidian.devLogFile) { $Config.obsidian.devLogFile } else { "AI_Portal_DevLog.md" }
}

$FullPath = Join-Path $VaultPath $RelFile
$ParentDir = Split-Path -Parent $FullPath
if ($ParentDir -and -not (Test-Path $ParentDir)) { New-Item -ItemType Directory -Path $ParentDir -Force | Out-Null }

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$NowStr = (Get-Date).ToString("yyyy-MM-dd HH:mm")
$DateOnly = (Get-Date).ToString("yyyy-MM-dd")

if (-not (Test-Path $FullPath)) {
  $HeaderTitle = if ($Target -eq "ai") { "AI Portal — AI 大腦洞察與摘要紀錄" } else { "AI Portal — 開發與串接紀錄 (DevLog)" }
  $HeaderTag = if ($Target -eq "ai") { "AI-Insights" } else { "DevLog" }
  $Header = @"
---
created: $DateOnly
tags: [AI-Portal, $HeaderTag]
---

# $HeaderTitle

> 本筆記由 ORBITAL Work Portal 自動追加紀錄（Append-only，絕不覆蓋既有內容）。

"@
  [System.IO.File]::WriteAllText($FullPath, $Header, $Utf8NoBom)
}

$Entry = @"

---

## $NowStr — $Title
- **類型**：$Category
- **脈絡**：#$Thread

$($Details.Trim())

"@

[System.IO.File]::AppendAllText($FullPath, $Entry, $Utf8NoBom)
Write-Host "[OBSIDIAN WRITE] Appended entry to: $FullPath" -ForegroundColor Green

if (-not $SkipResync) {
  $SyncObs = Join-Path $PSScriptRoot "sync_obsidian.ps1"
  if (Test-Path $SyncObs) { try { & $SyncObs } catch {} }
}
