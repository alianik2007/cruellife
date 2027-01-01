@echo off
title Cruellife Roleplay - Stop All
echo [Cruellife] Stopping Website, Discord Bot, and Cloudflare Tunnel...

powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { ($_.CommandLine -like '*rp-server-portal*' -and ($_.CommandLine -like '*next*start*' -or $_.CommandLine -like '*bot/index.mjs*' -or $_.CommandLine -like '*bot\index.mjs*' -or $_.CommandLine -like '*keep-alive.mjs*')) -or $_.Name -eq 'cloudflared.exe' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"

echo [Cruellife] All services stopped.
pause
