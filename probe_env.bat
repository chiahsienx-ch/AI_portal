@echo off
chcp 65001 >nul
title ORBITAL // Company Environment Probe
echo ============================================================
echo   ORBITAL // Windows Environment Probe
echo ============================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\probe_env.ps1"
echo.
echo Done! Inspect ENV_REPORT.md and provide it to your company Local AI.
pause
