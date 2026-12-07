#!/usr/bin/env bash
# SwordIdle（一剑问道）Linux 云服务器一键更新与重启脚本（零第三方依赖，仅需 Python 3.9+）
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${PORT:-8766}"
LOG_FILE="${APP_DIR}/data/server.log"
PID_FILE="${APP_DIR}/data/server.pid"

cd "$APP_DIR"
mkdir -p "${APP_DIR}/data"

echo "[SwordIdle] 1/3 拉取最新代码..."
git pull --ff-only origin main

echo "[SwordIdle] 2/3 停止旧进程（如有）..."
if [[ -f "$PID_FILE" ]]; then
  OLD_PID="$(cat "$PID_FILE" || true)"
  if [[ -n "$OLD_PID" ]] && kill -0 "$OLD_PID" 2>/dev/null; then
    kill "$OLD_PID" || true
    sleep 1
  fi
fi
pkill -f "server/app.py" 2>/dev/null || true

echo "[SwordIdle] 3/3 后台启动服务（端口 ${PORT}）..."
nohup env PORT="$PORT" python3 "${APP_DIR}/server/app.py" >> "$LOG_FILE" 2>&1 &
NEW_PID=$!
echo "$NEW_PID" > "$PID_FILE"
sleep 1

if kill -0 "$NEW_PID" 2>/dev/null; then
  echo "[SwordIdle] 部署成功！PID=${NEW_PID}，访问 http://<你的服务器IP>:${PORT}/"
  echo "  - PC 浏览器访问自动进入 3D 水墨大世界 + 摸鱼模式（/web.html）"
  echo "  - 手机浏览器或 /?mode=mobile 自动进入 460px 竖屏水墨版"
else
  echo "[SwordIdle] 启动失败，请查看日志：${LOG_FILE}"
  exit 1
fi
