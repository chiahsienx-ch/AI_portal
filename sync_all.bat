@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run_all_sync.ps1"
if %errorlevel% neq 0 (
  echo [WARN] Some sync adapters reported warnings. Check output above.
)
