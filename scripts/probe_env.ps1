<#
.SYNOPSIS
  Corporate Windows Environment Probe -> Outputs ENV_REPORT.md.
#>

$ErrorActionPreference = "Continue"
. (Join-Path $PSScriptRoot "common_io.ps1")
$RootDir = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $RootDir "config\portal.config.json"
$ReportPath = Join-Path $RootDir "ENV_REPORT.md"

$Config = if (Test-Path $ConfigPath) { Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json } else { $null }

function Test-LocalHttp([string]$Url) {
  if (-not $Url) { return "NOT_SET" }
  try {
    $Req = [System.Net.WebRequest]::Create($Url)
    $Req.Timeout = 2000
    $Req.Method = "GET"
    $Resp = $Req.GetResponse()
    $Code = [int]$Resp.StatusCode
    $Resp.Close()
    return "REACHABLE (HTTP $Code)"
  } catch [System.Net.WebException] {
    if ($_.Exception.Response) { return "REACHABLE (HTTP $([int]$_.Exception.Response.StatusCode))" }
    return "UNREACHABLE"
  } catch { return "UNREACHABLE" }
}

$PsVer = $PSVersionTable.PSVersion.ToString()
$PyVer = "NOT_INSTALLED"
foreach ($Cmd in @("python", "py")) {
  if (Get-Command $Cmd -ErrorAction SilentlyContinue) {
    try { $PyVer = "$Cmd ($(& $Cmd --version 2>&1))"; break } catch {}
  }
}

$VaultPath = if ($Config -and $Config.obsidian) { $Config.obsidian.vaultPath } else { "" }
$VaultStatus = "NOT_CONFIGURED"
$VaultWritable = "NO"
if ($VaultPath -and (Test-Path $VaultPath)) {
  $MdCount = (Get-ChildItem -Path $VaultPath -Filter "*.md" -Recurse -File -ErrorAction SilentlyContinue | Measure-Object).Count
  $VaultStatus = "FOUND ($MdCount markdown files)"
  try {
    $ProbeFile = Join-Path $VaultPath ".portal_write_test.tmp"
    [System.IO.File]::WriteAllText($ProbeFile, "ok")
    Remove-Item $ProbeFile -Force -ErrorAction SilentlyContinue
    $VaultWritable = "YES"
  } catch { $VaultWritable = "NO (Read-only)" }
}

$OutlookStatus = "UNAVAILABLE"
try {
  $Outlook = New-Object -ComObject Outlook.Application
  $Inbox = $Outlook.GetNamespace("MAPI").GetDefaultFolder(6)
  $OutlookStatus = "AVAILABLE (Inbox items: $($Inbox.Items.Count))"
} catch {
  $OutlookStatus = "BLOCKED_OR_NEW_OUTLOOK ($($_.Exception.Message -replace '[\r\n]+', ' '))"
}

$OneDriveDirs = @()
foreach ($EnvName in @("OneDrive", "OneDriveCommercial", "OneDriveConsumer")) {
  $Val = [Environment]::GetEnvironmentVariable($EnvName)
  if ($Val -and (Test-Path $Val) -and ($OneDriveDirs -notcontains $Val)) { $OneDriveDirs += $Val }
}
$OneDriveSummary = if ($OneDriveDirs.Count -gt 0) { $OneDriveDirs -join "; " } else { "NOT_FOUND" }

$ConfiguredLlm = if ($Config -and $Config.aiBrain) { $Config.aiBrain.endpoint } else { "" }
$LlmConfiguredStatus = Test-LocalHttp $ConfiguredLlm
$OllamaStatus = Test-LocalHttp "http://127.0.0.1:11434/api/tags"
$Local1234Status = Test-LocalHttp "http://127.0.0.1:1234/v1/models"

$EmailRec = if ($OutlookStatus -like "AVAILABLE*") {
  "方案 A：啟用 scripts/sync_email_template.ps1（Mode = outlook_com）"
} elseif ($OneDriveDirs.Count -gt 0) {
  "方案 B：Power Automate 寫入 OneDrive -> inbox_drop/email/（免 API）"
} else {
  "方案 D：拖入 .eml / .txt 至 inbox_drop/email/ 或使用網頁快速貼入"
}

$TeamsRec = if ($OneDriveDirs.Count -gt 0) {
  "方案 B：Power Automate 將 @提及寫成 JSON -> inbox_drop/teams/"
} else {
  "方案 C/D：內網 HTTP API 或網頁快速貼入"
}

$NowStr = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss zzz")
$Report = @"
# ENV_REPORT.md — 公司 Windows 環境體檢報告

> 產生時間：$NowStr
> 請公司地端 AI 嚴格依據下表選擇可用方案，禁止嘗試未支援的 API 或任何對外商業 AI。

## 1. 系統環境
- **PowerShell**：$PsVer
- **Python**：$PyVer
- **專案目錄**：$RootDir

## 2. 介面探測結果
| 模組 / 介面 | 探測結果 | 備註 |
| :--- | :--- | :--- |
| **Obsidian Vault** | $VaultStatus | 寫回權限：$VaultWritable |
| **Classic Outlook COM** | $OutlookStatus | 若為 BLOCKED 改採方案 B/D |
| **OneDrive 本機同步** | $OneDriveSummary | 可搭配 Power Automate 投遞 |
| **已設定地端 LLM** | $LlmConfiguredStatus | $ConfiguredLlm |
| **Ollama (11434)** | $OllamaStatus | 預設本機端點：`http://127.0.0.1:11434/api/chat` |
| **Local Server (1234)** | $Local1234Status | 預設本機端點：`http://127.0.0.1:1234/v1/chat/completions` |

## 3. 建議接線方案
- **Email**：$EmailRec
- **Teams**：$TeamsRec
"@

Write-Utf8Atomic -TargetPath $ReportPath -Content $Report
Write-Host "[OK] Environment report written to: $ReportPath" -ForegroundColor Green
