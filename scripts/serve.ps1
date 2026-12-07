<#
.SYNOPSIS
  Zero-dependency Windows HTTP Server + Background Auto-Sync + Intranet-Only AI Proxy.
  Binds ONLY to 127.0.0.1 and blocks all outbound external commercial AI endpoints.
#>

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "common_io.ps1")
$RootDir = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $RootDir "config\portal.config.json"
$DataDir = Join-Path $RootDir "data"

function Read-PortalConfig {
  return (Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json)
}

$Config = Read-PortalConfig
$HostAddr = if ($Config.portal.host) { $Config.portal.host } else { "127.0.0.1" }
$Port = if ($Config.portal.port) { [int]$Config.portal.port } else { 8765 }
$SyncSec = if ($Config.portal.backgroundSyncSeconds) { [int]$Config.portal.backgroundSyncSeconds } else { 60 }
$Prefix = "http://${HostAddr}:${Port}/"

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".ico"  = "image/x-icon"
  ".md"   = "text/markdown; charset=utf-8"
}

function Send-JsonResponse($Res, $Obj, [int]$StatusCode = 200) {
  $Payload = ($Obj | ConvertTo-Json -Depth 8 -Compress)
  $Bytes = [System.Text.Encoding]::UTF8.GetBytes($Payload)
  $Res.ContentType = "application/json; charset=utf-8"
  $Res.Headers.Add("Cache-Control", "no-store")
  $Res.StatusCode = $StatusCode
  $Res.ContentLength64 = $Bytes.Length
  $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
}

function Read-RequestBody($Req) {
  $Reader = New-Object System.IO.StreamReader($Req.InputStream, [System.Text.Encoding]::UTF8)
  try { return $Reader.ReadToEnd() } finally { $Reader.Dispose() }
}

function Build-WorkspaceDigest([string]$ThreadFilter) {
  $Lines = @()
  foreach ($Pair in @(
    @{ file = "obsidian.json"; label = "Obsidian筆記" },
    @{ file = "email.json";    label = "Email信件" },
    @{ file = "teams.json";    label = "Teams訊息" }
  )) {
    $P = Join-Path $DataDir $Pair.file
    if (-not (Test-Path $P)) { continue }
    try {
      $Obj = Get-Content -Path $P -Raw -Encoding UTF8 | ConvertFrom-Json
      $Items = @($Obj.items)
      if ($ThreadFilter -and $ThreadFilter -ne "all") {
        $Items = @($Items | Where-Object { $_.thread -eq $ThreadFilter })
      }
      $Lines += "[$($Pair.label)]"
      foreach ($It in ($Items | Select-Object -First 8)) {
        $Title = if ($It.title) { $It.title } elseif ($It.subject) { $It.subject } else { "$($It.channel) ($($It.sender))" }
        $Lines += "- $Title : $($It.summary)"
      }
    } catch {}
  }
  return ($Lines -join "`n")
}

function Invoke-PortalSync {
  $SyncScript = Join-Path $PSScriptRoot "run_all_sync.ps1"
  if (Test-Path $SyncScript) {
    try { & $SyncScript | Out-Host; return $true }
    catch { Write-Host "[SYNC WARN] $($_.Exception.Message)" -ForegroundColor Yellow; return $false }
  }
  return $false
}

function Invoke-AiBrief {
  param([switch]$Force)
  $BriefScript = Join-Path $PSScriptRoot "sync_ai_brain.ps1"
  if (Test-Path $BriefScript) {
    try {
      if ($Force) { & $BriefScript -Force | Out-Host } else { & $BriefScript | Out-Host }
      return $true
    } catch {
      Write-Host "[AI BRIEF WARN] $($_.Exception.Message)" -ForegroundColor Yellow
      return $false
    }
  }
  return $false
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)

try { $Listener.Start() } catch {
  Write-Host "[ERROR] Failed to start listener on $Prefix. Change 'port' in config/portal.config.json." -ForegroundColor Red
  exit 1
}

Write-Host "[OK] Portal running at ${Prefix}portal/index.html" -ForegroundColor Cyan
Write-Host "[OK] Auto-sync interval: ${SyncSec}s (Press Ctrl+C to stop)" -ForegroundColor DarkGray

Invoke-PortalSync | Out-Null
$LastSyncTime = Get-Date
$LastScheduleSlot = ""

Start-Process "${Prefix}portal/index.html"

try {
  while ($Listener.IsListening) {
    $ContextTask = $Listener.GetContextAsync()

    while (-not $ContextTask.AsyncWaitHandle.WaitOne(1000)) {
      $Now = Get-Date
      if ($SyncSec -gt 0 -and ($Now - $LastSyncTime).TotalSeconds -ge $SyncSec) {
        $LastSyncTime = $Now
        Write-Host "[AUTO-SYNC] $($Now.ToString('HH:mm:ss')) Running scheduled sync..." -ForegroundColor DarkCyan
        Invoke-PortalSync | Out-Null
      }
      $LiveCfg = Read-PortalConfig
      if ($LiveCfg.aiBrain -and $LiveCfg.aiBrain.scheduleTimes) {
        $SlotKey = $Now.ToString("yyyy-MM-dd HH:mm")
        $HHmm = $Now.ToString("HH:mm")
        if (($LiveCfg.aiBrain.scheduleTimes -contains $HHmm) -and $LastScheduleSlot -ne $SlotKey) {
          $LastScheduleSlot = $SlotKey
          Write-Host "[PROACTIVE PULSE] Triggered scheduled slot $HHmm" -ForegroundColor DarkYellow
          Invoke-AiBrief -Force | Out-Null
        }
      }
    }

    $Context = $ContextTask.GetAwaiter().GetResult()
    $Req = $Context.Request
    $Res = $Context.Response

    try {
      $RawPath = $Req.Url.AbsolutePath

      if ($RawPath -eq "/api/sync" -and $Req.HttpMethod -eq "POST") {
        $ok = Invoke-PortalSync
        $LastSyncTime = Get-Date
        Send-JsonResponse $Res @{ ok = $ok; syncedAt = (Get-Date).ToString("o") }
        continue
      }

      if ($RawPath -eq "/api/ai/status" -and $Req.HttpMethod -eq "GET") {
        $LiveCfg = Read-PortalConfig
        $Ai = $LiveCfg.aiBrain
        Send-JsonResponse $Res @{
          enabled  = [bool]($Ai -and $Ai.enabled)
          provider = if ($Ai) { [string]$Ai.provider } else { "none" }
          model    = if ($Ai) { [string]$Ai.model } else { "" }
          endpoint = if ($Ai) { [string]$Ai.endpoint } else { "" }
        }
        continue
      }

      if ($RawPath -eq "/api/ai/brief" -and $Req.HttpMethod -eq "POST") {
        $ok = Invoke-AiBrief -Force
        Send-JsonResponse $Res @{ ok = $ok; updatedAt = (Get-Date).ToString("o") }
        continue
      }

      if ($RawPath -eq "/api/obsidian/append" -and $Req.HttpMethod -eq "POST") {
        $BodyStr = Read-RequestBody $Req
        $InputObj = if ($BodyStr) { $BodyStr | ConvertFrom-Json } else { @{} }
        $Target = if ($InputObj.target -eq "ai") { "ai" } else { "devlog" }
        $Title = if ($InputObj.title) { [string]$InputObj.title } else { "Portal 自動紀錄" }
        $Details = if ($InputObj.details) { [string]$InputObj.details } else { "" }
        $Category = if ($InputObj.category) { [string]$InputObj.category } else { if ($Target -eq "ai") { "AI-Insight" } else { "DevLog" } }
        $Thread = if ($InputObj.thread) { [string]$InputObj.thread } else { "ai-portal" }

        $AppendScript = Join-Path $PSScriptRoot "append_obsidian_log.ps1"
        try {
          & $AppendScript -Target $Target -Title $Title -Details $Details -Category $Category -Thread $Thread | Out-Host
          Send-JsonResponse $Res @{ ok = $true; target = $Target; writtenAt = (Get-Date).ToString("o") }
        } catch {
          Send-JsonResponse $Res @{ ok = $false; error = $_.Exception.Message } 200
        }
        continue
      }

      if ($RawPath -eq "/api/ingest" -and $Req.HttpMethod -eq "POST") {
        $BodyStr = Read-RequestBody $Req
        $InputObj = if ($BodyStr) { $BodyStr | ConvertFrom-Json } else { @{} }
        $Target = if ($InputObj.target -eq "teams") { "teams" } else { "email" }
        $RawText = ([string]$InputObj.rawText).Trim()
        $Thread = if ($InputObj.thread -and $InputObj.thread -ne "all") { [string]$InputObj.thread } else { "ai-portal" }

        if (-not $RawText) {
          Send-JsonResponse $Res @{ ok = $false; error = "Empty text" } 200
          continue
        }

        try {
          $Lines = ($RawText -split "`r?`n") | Where-Object { $_.Trim() -ne "" }
          $FirstLine = if ($Lines.Count -gt 0) { $Lines[0].Trim() } else { "手動匯入訊息" }
          $Summary = ($RawText -replace "\s+", " ")
          if ($Summary.Length -gt 160) { $Summary = $Summary.Substring(0, 160) + "..." }
          $NowIso = (Get-Date).ToString("o")
          $StampId = (Get-Date).ToString("yyyyMMddHHmmss")

          if ($Target -eq "email") {
            $Path = Join-Path $DataDir "email.json"
            $Doc = if (Test-Path $Path) { Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json } else { [ordered]@{ source = "email"; updatedAt = $NowIso; status = "ok"; unreadCount = 0; items = @() } }
            $NewItem = [ordered]@{
              id             = "ingest-mail-$StampId"
              subject        = if ($InputObj.title) { [string]$InputObj.title } else { $FirstLine }
              sender         = if ($InputObj.sender) { [string]$InputObj.sender } else { "快速貼入匯入" }
              receivedAt     = $NowIso
              unread         = $true
              priority       = if ($RawText -match "緊急|Urgent|Action|確認|核准") { "high" } else { "normal" }
              actionRequired = ($RawText -match "Action|確認|回覆|核准|簽核")
              summary        = $Summary
              body           = $RawText
              tags           = @("QuickIngest", "Email")
              thread         = $Thread
              url            = "https://outlook.office.com/mail/"
            }
            $Merged = @($NewItem) + @($Doc.items) | Select-Object -First 25
            $OutObj = [ordered]@{
              source      = "email"
              updatedAt   = $NowIso
              status      = "ok"
              unreadCount = ($Merged | Where-Object { $_.unread }).Count
              items       = $Merged
            }
            Write-Utf8Atomic -TargetPath $Path -Content ($OutObj | ConvertTo-Json -Depth 8)
          } else {
            $Path = Join-Path $DataDir "teams.json"
            $Doc = if (Test-Path $Path) { Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json } else { [ordered]@{ source = "teams"; updatedAt = $NowIso; status = "ok"; unreadMentions = 0; items = @() } }
            $NewItem = [ordered]@{
              id          = "ingest-teams-$StampId"
              channel     = if ($InputObj.title) { [string]$InputObj.title } else { "Teams 快速貼入" }
              sender      = if ($InputObj.sender) { [string]$InputObj.sender } else { "快速匯入" }
              timestamp   = $NowIso
              mentionedMe = ($RawText -match "@")
              summary     = $Summary
              tags        = @("QuickIngest", "Teams")
              thread      = $Thread
              url         = "https://teams.microsoft.com/"
            }
            $Merged = @($NewItem) + @($Doc.items) | Select-Object -First 25
            $OutObj = [ordered]@{
              source         = "teams"
              updatedAt      = $NowIso
              status         = "ok"
              unreadMentions = ($Merged | Where-Object { $_.mentionedMe }).Count
              items          = $Merged
            }
            Write-Utf8Atomic -TargetPath $Path -Content ($OutObj | ConvertTo-Json -Depth 8)
          }
          Send-JsonResponse $Res @{ ok = $true; target = $Target; updatedAt = $NowIso }
        } catch {
          Send-JsonResponse $Res @{ ok = $false; error = $_.Exception.Message } 200
        }
        continue
      }

      if ($RawPath -eq "/api/ai/chat" -and $Req.HttpMethod -eq "POST") {
        $LiveCfg = Read-PortalConfig
        $Ai = $LiveCfg.aiBrain
        $BodyStr = Read-RequestBody $Req
        $InputObj = if ($BodyStr) { $BodyStr | ConvertFrom-Json } else { @{} }
        $UserMsg = [string]$InputObj.message
        $ThreadFilter = [string]$InputObj.thread

        if (-not $Ai -or -not $Ai.enabled -or -not $Ai.endpoint) {
          Send-JsonResponse $Res @{ ok = $false; mode = "unconfigured"; error = "aiBrain.enabled is false in config/portal.config.json" } 200
          continue
        }

        if (-not (Test-IsIntranetEndpoint $Ai.endpoint)) {
          Send-JsonResponse $Res @{ ok = $false; mode = "blocked_external"; error = "Security policy: only localhost or intranet private LLM endpoints are allowed." } 200
          continue
        }

        try {
          $Digest = Build-WorkspaceDigest $ThreadFilter
          $Headers = @{ "Content-Type" = "application/json; charset=utf-8" }
          if ($Ai.apiKeyEnv) {
            $KeyVal = [Environment]::GetEnvironmentVariable($Ai.apiKeyEnv)
            if ($KeyVal) { $Headers["Authorization"] = "Bearer $KeyVal" }
          }
          $LlmBody = [ordered]@{
            model       = $Ai.model
            stream      = $false
            temperature = 0.3
            messages    = @(
              @{ role = "system"; content = $Ai.systemPrompt },
              @{ role = "user";   content = "以下是我目前的工作入口資料摘要：`n$Digest`n`n使用者問題：$UserMsg" }
            )
          }
          $LlmBytes = [System.Text.Encoding]::UTF8.GetBytes(($LlmBody | ConvertTo-Json -Depth 6))
          $Timeout = if ($Ai.timeoutSeconds) { [int]$Ai.timeoutSeconds } else { 45 }
          $LlmResp = Invoke-RestMethod -Uri $Ai.endpoint -Method Post -Headers $Headers -Body $LlmBytes -TimeoutSec $Timeout
          $Reply = Extract-LocalLlmText $LlmResp
          Send-JsonResponse $Res @{ ok = $true; mode = "local_llm"; model = [string]$Ai.model; reply = $Reply }
        } catch {
          Send-JsonResponse $Res @{ ok = $false; mode = "llm_error"; error = $_.Exception.Message } 200
        }
        continue
      }

      if ($RawPath -eq "/" -or $RawPath -eq "") {
        $Res.StatusCode = 302
        $Res.Headers.Add("Location", "/portal/index.html")
        continue
      }

      $RelPath = ($RawPath.TrimStart("/") -replace "/", "\")
      $FullPath = [System.IO.Path]::GetFullPath((Join-Path $RootDir $RelPath))

      if (-not $FullPath.StartsWith($RootDir, [System.StringComparison]::OrdinalIgnoreCase)) {
        $Res.StatusCode = 403
        continue
      }

      if (Test-Path $FullPath -PathType Leaf) {
        $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
        $Res.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
        $Res.Headers.Add("Cache-Control", "no-store")
        $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
        $Res.StatusCode = 200
        $Res.ContentLength64 = $Bytes.Length
        $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
      } else {
        $Res.StatusCode = 404
        $Bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $RawPath")
        $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
      }
    } finally {
      $Res.OutputStream.Close()
    }
  }
} finally {
  $Listener.Stop()
  $Listener.Close()
}
