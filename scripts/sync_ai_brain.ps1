<#
.SYNOPSIS
  LOCAL AI BRAIN BRIEFING GENERATOR (Intranet-Only + 15-min Cooldown + Change Gate + Atomic Write).
#>

param([switch]$Force)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "common_io.ps1")
$RootDir = Split-Path -Parent $PSScriptRoot
$ConfigPath = Join-Path $RootDir "config\portal.config.json"
$DataDir = Join-Path $RootDir "data"
$OutPath = Join-Path $DataDir "brain.json"

$Config = Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
$AiCfg = $Config.aiBrain

# 0. Cooldown & Data-Change Gate (bypassed when -Force is passed)
if (-not $Force -and (Test-Path $OutPath)) {
  $CooldownMin = if ($AiCfg -and $null -ne $AiCfg.minBriefIntervalMinutes) { [double]$AiCfg.minBriefIntervalMinutes } else { 15 }
  $OnlyOnChange = if ($AiCfg -and $null -ne $AiCfg.onlyRunWhenDataChanged) { [bool]$AiCfg.onlyRunWhenDataChanged } else { $true }
  $BrainMtime = (Get-Item $OutPath).LastWriteTime
  $ElapsedMin = ((Get-Date) - $BrainMtime).TotalMinutes

  if ($CooldownMin -gt 0 -and $ElapsedMin -lt $CooldownMin) {
    Write-Host "[AI BRAIN] Cooldown active ($([Math]::Ceiling($CooldownMin - $ElapsedMin)) min left). Skipping." -ForegroundColor DarkGray
    exit 0
  }
  if ($OnlyOnChange) {
    $Changed = $false
    foreach ($SrcFile in @("obsidian.json", "email.json", "teams.json")) {
      $Sp = Join-Path $DataDir $SrcFile
      if ((Test-Path $Sp) -and ((Get-Item $Sp).LastWriteTime -gt $BrainMtime)) { $Changed = $true; break }
    }
    if (-not $Changed) {
      Write-Host "[AI BRAIN] No data changes since last briefing. Skipping." -ForegroundColor DarkGray
      exit 0
    }
  }
}

function Load-JsonSafe([string]$Name) {
  $P = Join-Path $DataDir $Name
  if (-not (Test-Path $P)) { return $null }
  try { return (Get-Content -Path $P -Raw -Encoding UTF8 | ConvertFrom-Json) } catch { return $null }
}

$Obs = Load-JsonSafe "obsidian.json"
$Eml = Load-JsonSafe "email.json"
$Tms = Load-JsonSafe "teams.json"

# 1. External Obsidian Memory Notes
$MemoryNotes = @()
if ($Obs -and $Obs.items) {
  $MemTags = if ($AiCfg -and $AiCfg.memoryTags) { @($AiCfg.memoryTags | ForEach-Object { ([string]$_).ToLowerInvariant() }) } else { @("memory", "pinned") }
  $MemoryNotes = @($Obs.items | Where-Object {
    $_.pinned -or (@($_.tags | Where-Object { $MemTags -contains ([string]$_).ToLowerInvariant() }).Count -gt 0)
  })
  if ($MemoryNotes.Count -eq 0) { $MemoryNotes = @($Obs.items | Select-Object -First 4) }
}

function Find-MemoryRef([string]$ThreadId) {
  if ($MemoryNotes.Count -eq 0) { return "外部筆記記憶庫" }
  $Match = $MemoryNotes | Where-Object { $_.thread -eq $ThreadId } | Select-Object -First 1
  if (-not $Match) { $Match = $MemoryNotes[0] }
  $Short = if ($Match.title.Length -gt 18) { $Match.title.Substring(0, 18) + "…" } else { $Match.title }
  return "記憶《$Short》"
}

$Priorities = @()
$PulseCards = @()
$CardIdx = 0

if ($Eml -and $Eml.items) {
  foreach ($M in ($Eml.items | Where-Object { $_.actionRequired -or $_.priority -eq "high" } | Select-Object -First 2)) {
    $CardIdx++
    $Priorities += [ordered]@{ title = $M.subject; reason = "Email 標記高優先或需處理 ($($M.sender))"; targetSource = "email"; targetId = $M.id; thread = [string]$M.thread }
    $PulseCards += [ordered]@{
      id = "pulse-$CardIdx"; dotType = if ($M.priority -eq "high") { "urgent" } else { "risk" }
      category = if ($M.actionRequired) { "主動待辦提醒" } else { "重點信件追蹤" }
      title = $M.subject; insight = $M.summary; memoryRef = (Find-MemoryRef ([string]$M.thread))
      targetSource = "email"; targetId = $M.id; thread = [string]$M.thread
    }
  }
}
if ($Tms -and $Tms.items) {
  foreach ($T in ($Tms.items | Where-Object { $_.mentionedMe } | Select-Object -First 2)) {
    $CardIdx++
    if ($Priorities.Count -lt 3) {
      $Priorities += [ordered]@{ title = "$($T.channel) — $($T.sender) @提及你"; reason = $T.summary; targetSource = "teams"; targetId = $T.id; thread = [string]$T.thread }
    }
    if ($PulseCards.Count -lt 4) {
      $PulseCards += [ordered]@{
        id = "pulse-$CardIdx"; dotType = "sync"; category = "Teams 即時對齊"
        title = "$($T.sender) 於 $($T.channel) 提及你"; insight = $T.summary; memoryRef = (Find-MemoryRef ([string]$T.thread))
        targetSource = "teams"; targetId = $T.id; thread = [string]$T.thread
      }
    }
  }
}
if ($Obs -and $Obs.items) {
  foreach ($N in ($Obs.items | Select-Object -First 3)) {
    if ($PulseCards.Count -ge 4) { break }
    $CardIdx++
    $OpenTk = @($N.tasks | Where-Object { -not $_.done })
    $PulseCards += [ordered]@{
      id = "pulse-$CardIdx"; dotType = "memory"; category = "外部記憶追蹤"; title = $N.title
      insight = if ($OpenTk.Count -gt 0) { "尚有 $($OpenTk.Count) 項未完成待辦：$($OpenTk[0].text)" } else { $N.summary }
      memoryRef = "記憶《$($N.folder)》"; targetSource = "obsidian"; targetId = $N.id; thread = [string]$N.thread
    }
  }
}

$FocusThread = if ($Priorities.Count -gt 0 -and $Priorities[0].thread) { $Priorities[0].thread } else { "ai-portal" }
$ScheduleLabel = if ($AiCfg -and $AiCfg.scheduleTimes) { "排程 " + (($AiCfg.scheduleTimes) -join " / ") } else { "定期排程" }

$DigestLines = @("=== Obsidian 外部記憶與筆記 ===")
if ($Obs -and $Obs.items) {
  foreach ($N in ($Obs.items | Select-Object -First 6)) { $DigestLines += "- [$($N.thread)] $($N.title): $($N.summary)" }
}
$DigestLines += "`n=== Email 摘要 ==="
if ($Eml -and $Eml.items) {
  foreach ($M in ($Eml.items | Select-Object -First 6)) { $DigestLines += "- [$($M.thread)] $($M.subject) ($($M.sender)): $($M.summary)" }
}
$DigestLines += "`n=== Teams 動態 ==="
if ($Tms -and $Tms.items) {
  foreach ($T in ($Tms.items | Select-Object -First 6)) { $DigestLines += "- [$($T.thread)] $($T.channel)/$($T.sender): $($T.summary)" }
}
$Digest = $DigestLines -join "`n"

$Headline = if ($Priorities.Count -gt 0) { "今日優先關注：$($Priorities[0].title)（共 $($Priorities.Count) 項高優先行動）" } else { "目前所有來源已同步，尚無緊急待辦。" }
$Brief = "（規則引擎摘要）`n" + (($Priorities | ForEach-Object -Begin { $i = 1 } -Process { "$i. $($_.title) — $($_.reason)"; $i++ }) -join "`n")
$UsedModel = "local-rule-engine"
$Status = "ok"

if ($AiCfg -and $AiCfg.enabled -and $AiCfg.endpoint) {
  if (-not (Test-IsIntranetEndpoint $AiCfg.endpoint)) {
    Write-Host "[SECURITY BLOCK] Refused non-intranet AI endpoint: $($AiCfg.endpoint)." -ForegroundColor Red
    $Status = "warning"
  } else {
    try {
      $Headers = @{ "Content-Type" = "application/json; charset=utf-8" }
      if ($AiCfg.apiKeyEnv) {
        $KeyVal = [Environment]::GetEnvironmentVariable($AiCfg.apiKeyEnv)
        if ($KeyVal) { $Headers["Authorization"] = "Bearer $KeyVal" }
      }
      $Prompt = "請根據以下工作資料，用繁體中文回覆：`n第1行寫一句35字內的「今日焦點一句話摘要」；`n接著換行寫3點精簡條列建議。不要使用 markdown 標題符號。`n`n$Digest"
      $BodyObj = [ordered]@{
        model = $AiCfg.model; stream = $false; temperature = 0.2
        messages = @(
          @{ role = "system"; content = $AiCfg.systemPrompt },
          @{ role = "user";   content = $Prompt }
        )
      }
      $BodyBytes = [System.Text.Encoding]::UTF8.GetBytes(($BodyObj | ConvertTo-Json -Depth 6))
      $Timeout = if ($AiCfg.timeoutSeconds) { [int]$AiCfg.timeoutSeconds } else { 45 }
      $Resp = Invoke-RestMethod -Uri $AiCfg.endpoint -Method Post -Headers $Headers -Body $BodyBytes -TimeoutSec $Timeout
      $Text = Extract-LocalLlmText $Resp
      if ($Text) {
        $SplitLines = ($Text -split "`r?`n") | Where-Object { $_.Trim() -ne "" }
        if ($SplitLines.Count -gt 0) { $Headline = $SplitLines[0].Trim() }
        $Brief = $Text
        $UsedModel = [string]$AiCfg.model
      }
    } catch {
      Write-Host "[AI BRAIN WARN] Local LLM failed, falling back to rule digest: $($_.Exception.Message)" -ForegroundColor Yellow
      $Status = "warning"
    }
  }
}

$NowDt = Get-Date
$SlotHHmm = $NowDt.ToString("HH:mm")
$Hour = $NowDt.Hour
$EdLabel = if ($Hour -lt 11) { "晨間重點早報" } elseif ($Hour -lt 16) { "午間脈絡更新" } else { "晚間收尾報告" }

$ObsCnt = if ($Obs -and $Obs.items) { @($Obs.items).Count } else { 0 }
$EmlCnt = if ($Eml -and $Eml.items) { @($Eml.items).Count } else { 0 }
$TmsCnt = if ($Tms -and $Tms.items) { @($Tms.items).Count } else { 0 }

$EdBullets = @()
$RawBriefLines = ($Brief -split "`r?`n") | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" -and $_ -notmatch "^（規則引擎" }
$IdxB = 0
foreach ($Pr in ($Priorities | Select-Object -First 3)) {
  $CleanText = if ($IdxB -lt $RawBriefLines.Count -and $UsedModel -ne "local-rule-engine") {
    ($RawBriefLines[$IdxB] -replace "^[\d\.\-\•\s]+", "")
  } else {
    "$($Pr.title) — $($Pr.reason)"
  }
  $EdBullets += [ordered]@{
    tag          = if ($Pr.targetSource -eq "email") { "信件重點" } elseif ($Pr.targetSource -eq "teams") { "頻道對齊" } else { "記憶追蹤" }
    text         = $CleanText
    targetSource = $Pr.targetSource
    targetId     = $Pr.targetId
    thread       = $Pr.thread
  }
  $IdxB++
}
if ($EdBullets.Count -eq 0) {
  $EdBullets += [ordered]@{ tag = "例行同步"; text = $Headline }
}

$NewEdition = [ordered]@{
  id          = "ed-" + $NowDt.ToString("yyyyMMdd-HHmm")
  slot        = $SlotHHmm
  label       = $EdLabel
  generatedAt = $NowDt.ToString("o")
  sourceStats = "彙整 $ObsCnt 篇筆記 · $EmlCnt 封信件 · $TmsCnt 則 Teams"
  summary     = $Headline
  bullets     = $EdBullets
}

$PrevEditions = @()
if (Test-Path $OutPath) {
  try {
    $OldBrain = Get-Content -Path $OutPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($OldBrain -and $OldBrain.editions) {
      $PrevEditions = @($OldBrain.editions | Where-Object { $_.id -ne $NewEdition.id } | Select-Object -First 4)
    }
  } catch {}
}
$AllEditions = @($NewEdition) + $PrevEditions
$ScheduleTimesArr = if ($AiCfg -and $AiCfg.scheduleTimes) { @($AiCfg.scheduleTimes) } else { @("08:30", "13:30", "17:30") }

$Payload = [ordered]@{
  source = "brain"; updatedAt = $NowDt.ToString("o"); status = $Status; model = $UsedModel
  scheduleSlot = $ScheduleLabel; scheduleTimes = $ScheduleTimesArr; memoryCount = $MemoryNotes.Count
  headline = $Headline; brief = $Brief; focusThread = $FocusThread
  editions = $AllEditions; pulseCards = $PulseCards; priorities = $Priorities
}
Write-Utf8Atomic -TargetPath $OutPath -Content ($Payload | ConvertTo-Json -Depth 8)
Write-Host "[AI BRAIN] Updated data/brain.json ($EdLabel @ $SlotHHmm) via $UsedModel" -ForegroundColor Green
