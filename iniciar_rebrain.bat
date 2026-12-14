@echo off
title rebrain — Servidor Local
cd /d "%~dp0"
echo Iniciando rebrain em http://127.0.0.1:5050 ...
start "" "http://127.0.0.1:5050"
python local_server\run.py
pause
