<#
.SYNOPSIS
  Zero-dependency Windows JSON Contract Validator for all 5 data files.
#>

$ErrorActionPreference = "Continue"
$RootDir = Split-Path -Parent $PSScriptRoot
$DataDir = Join-Path $RootDir "data"
$HasError = $false

function Assert-HasKey($Obj, [string]$Key, [string]$Ctx) {
  if ($null -eq $Obj -or -not ($Obj.PSObject.Properties.Name -contains $Key)) {
    Write-Host "  [FAIL] $Ctx missing required key: '$Key'" -ForegroundColor Red
    $script:HasError = $true
    return $false
  }
  return $true
}

function Test-JsonFile([string]$FileName, [string]$ExpectedSource, [string[]]$ItemKeys) {
  $Path = Join-Path $DataDir $FileName
  Write-Host "Checking $FileName ..." -ForegroundColor Cyan
  if (-not (Test-Path $Path)) { Write-Host "  [FAIL] Missing $Path" -ForegroundColor Red; $script:HasError = $true; return }
  try { $Data = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json }
  catch { Write-Host "  [FAIL] Invalid JSON: $($_.Exception.Message)" -ForegroundColor Red; $script:HasError = $true; return }

  Assert-HasKey $Data "source" $FileName | Out-Null
  Assert-HasKey $Data "updatedAt" $FileName | Out-Null
  Assert-HasKey $Data "status" $FileName | Out-Null
  if ($Data.source -ne $ExpectedSource) {
    Write-Host "  [FAIL] source must be '$ExpectedSource', got '$($Data.source)'" -ForegroundColor Red
    $script:HasError = $true
  }

  if ($ExpectedSource -eq "links") {
    if (Assert-HasKey $Data "categories" $FileName) {
      Write-Host "  [OK] Validated $($Data.categories.Count) link categories." -ForegroundColor Green
    }
  } elseif ($ExpectedSource -eq "brain") {
    Assert-HasKey $Data "headline" $FileName | Out-Null
    Assert-HasKey $Data "priorities" $FileName | Out-Null
    Write-Host "  [OK] Validated AI Brain briefing." -ForegroundColor Green
  } else {
    if (Assert-HasKey $Data "items" $FileName) {
      $Idx = 0
      foreach ($Item in $Data.items) {
        foreach ($K in $ItemKeys) { Assert-HasKey $Item $K "$FileName.items[$Idx]" | Out-Null }
        $Idx++
      }
      Write-Host "  [OK] Validated $Idx items." -ForegroundColor Green
    }
  }
}

Test-JsonFile "obsidian.json" "obsidian" @("id", "title", "updatedAt", "summary")
Test-JsonFile "email.json"    "email"    @("id", "subject", "sender", "receivedAt", "summary")
Test-JsonFile "teams.json"    "teams"    @("id", "channel", "sender", "timestamp", "summary")
Test-JsonFile "links.json"    "links"    @()
Test-JsonFile "brain.json"    "brain"    @()

Write-Host ""
if ($HasError) { Write-Host "VALIDATION FAILED." -ForegroundColor Red; exit 1 }
else { Write-Host "ALL DATA CONTRACTS PASSED!" -ForegroundColor Green; exit 0 }
