@echo off
cd /d "%~dp0"
if not exist node_modules\three (
 call npm.cmd ci
 if errorlevel 1 goto end
)
start "" http://localhost:3000
call npm.cmd start
:end
pause
