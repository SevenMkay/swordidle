@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动 SwordIdle · 一剑问道 (http://127.0.0.1:8766) ...
python server\app.py
pause
