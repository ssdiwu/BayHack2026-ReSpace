@echo off
setlocal
pushd "%~dp0decision" || exit /b 1
where node >nul 2>nul || goto :missing
node -e "process.exit(parseInt(process.versions.node)>=24?0:1)" || goto :missing
if not defined TWIN_DB set "TWIN_DB=..\data\twin.sqlite"
node twin/server.mjs
if errorlevel 1 goto :failed
popd
exit /b 0
:missing
echo Install Node.js 24 or newer, then try again.
:failed
echo ReSpace could not start. Check the message above or open demo.html offline.
popd
pause
exit /b 1
