@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
node online\host.js status
set "rc=%errorlevel%"
if not defined WV_BATCH pause
exit /b %rc%
