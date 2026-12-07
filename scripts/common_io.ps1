<#
.SYNOPSIS
  Shared I/O and Intranet Security Helpers (Windows PowerShell 5.1+ / 7+).
  - Enables TLS 1.2 for intranet HTTPS calls
  - Write-Utf8Atomic: temp file + atomic replace (no half-written JSON reads)
  - Test-IsIntranetEndpoint: blocks external public commercial AI endpoints
  - Extract-LocalLlmText: supports /api/chat, /v1/chat/completions, /api/generate
#>

try {
  [System.Net.ServicePointManager]::SecurityProtocol =
    [System.Net.ServicePointManager]::SecurityProtocol -bor [System.Net.SecurityProtocolType]::Tls12
} catch {}

function Write-Utf8Atomic {
  param(
    [Parameter(Mandatory = $true)][string]$TargetPath,
    [Parameter(Mandatory = $true)][string]$Content
  )

  $Parent = Split-Path -Parent $TargetPath
  if ($Parent -and -not (Test-Path $Parent)) {
    New-Item -ItemType Directory -Path $Parent -Force | Out-Null
  }

  $Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  $TmpPath = "$TargetPath.tmp.$PID"

  try {
    [System.IO.File]::WriteAllText($TmpPath, $Content, $Utf8NoBom)
    if (Test-Path $TargetPath) {
      try {
        [System.IO.File]::Replace($TmpPath, $TargetPath, $null, $true)
      } catch {
        Move-Item -Path $TmpPath -Destination $TargetPath -Force
      }
    } else {
      Move-Item -Path $TmpPath -Destination $TargetPath -Force
    }
  } finally {
    if (Test-Path $TmpPath) {
      Remove-Item -Path $TmpPath -Force -ErrorAction SilentlyContinue
    }
  }
}

function Test-IsIntranetEndpoint {
  param([string]$Url)
  if (-not $Url) { return $false }
  try {
    $Uri = [System.Uri]$Url
    if ($Uri.Scheme -notin @("http", "https")) { return $false }
    $HostName = $Uri.Host.ToLowerInvariant()
    if ($HostName -in @("localhost", "127.0.0.1", "::1")) { return $true }
    if ($HostName -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)') { return $true }
    if ($HostName -notmatch '\.' -or $HostName -match '\.(local|internal|lan|corp|intranet)$') { return $true }
    return $false
  } catch {
    return $false
  }
}

function Extract-LocalLlmText {
  param($Resp)
  if ($null -eq $Resp) { return "" }
  if ($Resp.choices -and $Resp.choices.Count -gt 0 -and $Resp.choices[0].message) {
    return ([string]$Resp.choices[0].message.content).Trim()
  }
  if ($Resp.message -and $Resp.message.content) {
    return ([string]$Resp.message.content).Trim()
  }
  if ($Resp.response) {
    return ([string]$Resp.response).Trim()
  }
  return ""
}
