@echo off
title IWSM Live 1-Second Market Server
cd /d "%~dp0.."
set IWSM_ALLOWED_ORIGINS=https://dragodev-ai.github.io
set IWSM_PUBLIC_LIVE_NSE=1
set ALICEBLUE_REFRESH_SECONDS=1
echo Starting IWSM Live 1-Second Market Server on http://127.0.0.1:4174 ...
echo (Also allows direct connection from https://dragodev-ai.github.io)
start "" "http://127.0.0.1:4174/market-analysis.html#market-heatmap"
node tools\local-preview.cjs
pause
