@echo off
setlocal

where node.exe >nul 2>&1
if errorlevel 1 (
	echo Node.js is required. Install it from https://nodejs.org/ and try again. 1>&2
	pause
	exit /b 1
)

node.exe "%~dp0tools\preview.mjs" "%~1"
set "server_exit=%errorlevel%"
if not "%server_exit%"=="0" (
	echo Local server exited with code %server_exit%. See the error above. 1>&2
	pause
)
exit /b %server_exit%