@echo off
title Cruellife Roleplay - Launcher
cd /d "%~dp0"
if not exist "logs" mkdir logs

if not exist ".next" (
  echo [Cruellife] Building production app...
  call npm.cmd run build
  if errorlevel 1 (
    echo Build failed!
    pause
    exit /b 1
  )
)

echo [Cruellife] Starting Website (auto-restart enabled)...
start "Cruellife-Web" /min node scripts\keep-alive.mjs web node node_modules\next\dist\bin\next start -p 3000 -H 127.0.0.1

echo [Cruellife] Starting Discord Bot (auto-restart enabled)...
start "Cruellife-Bot" /min node scripts\keep-alive.mjs bot node bot\index.mjs

echo [Cruellife] Starting Cloudflare Tunnel...
start "Cruellife-Tunnel" /min cloudflared tunnel --url http://127.0.0.1:3000 --no-autoupdate --logfile logs\tunnel.log

echo.
echo Cruellife Website + Discord Bot + Tunnel are running!
echo Run stop-cruellife.bat anytime to stop all services.
pause
