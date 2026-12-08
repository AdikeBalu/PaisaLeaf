@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies, this may take a minute...
  call npm install
  if errorlevel 1 (
    echo npm install failed. Check the messages above.
    pause
    exit /b 1
  )
)

echo.
echo Starting PaisaLeaf...
echo Local:   http://localhost:5178/
echo Hotspot: http://10.44.16.75:5178/
echo Press Ctrl+C in this window to stop the server.
echo.

call npm run dev -- --port 5178 --host --open

echo.
echo Server stopped.
pause
