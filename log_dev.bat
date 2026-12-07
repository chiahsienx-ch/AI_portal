@echo off
chcp 65001 >nul
if "%~1"=="" (
  echo Usage: log_dev.bat "Change Title" "Change details..."
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\append_obsidian_log.ps1" -Target devlog -Title "%~1" -Details "%~2" -Category "DevLog"
