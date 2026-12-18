@echo off
title WildRoute AI
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Download the LTS version from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing dependencies. This takes a minute the first time...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

if not exist server\.env copy server\.env.example server\.env >nul

echo.
echo Starting WildRoute AI...
echo   App:  http://localhost:5173
echo   API:  http://localhost:5000
echo Close this window to stop.
echo.
start ""  http://localhost:5000
call npm run dev
pause
