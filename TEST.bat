@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0launch.ps1" -TestMode
set "rc=%errorlevel%"
if not defined WV_BATCH pause
exit /b %rc%
