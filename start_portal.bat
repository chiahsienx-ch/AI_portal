@echo off
chcp 65001 >nul
title ORBITAL // WORK PORTAL Server
echo ============================================================
echo   ORBITAL // WORK PORTAL (Windows Zero-Install Launcher)
echo ============================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\serve.ps1"
pause
