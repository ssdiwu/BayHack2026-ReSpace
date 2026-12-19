#!/bin/sh
set -eu
cd "$(dirname "$0")"
MODEL_ROOT="${RESPACE_MODEL_CACHE:-$HOME/.ollama}"
if [ ! -f ../dist/易场-完整演示.html ]; then
  echo "请先在 decision 目录运行 npm ci 和 npm run build。"
  exit 1
fi
if [ ! -d node_modules/@earendil-works/pi-agent-core ]; then
  npm ci --ignore-scripts --prefer-offline --no-audit --no-fund
fi
if ! curl -fsS --max-time 1 http://127.0.0.1:11465/api/tags >/dev/null 2>&1; then
  if ! command -v ollama >/dev/null 2>&1; then
    echo "需要本机已安装 Ollama。离线手动演示不受影响。"
    exit 1
  fi
  mkdir -p "$MODEL_ROOT"
  OLLAMA_MODELS="${OLLAMA_MODELS:-$MODEL_ROOT/models}" OLLAMA_HOST=127.0.0.1:11465 OLLAMA_CONTEXT_LENGTH=4096 \
    ollama serve >>"$MODEL_ROOT/respace-ollama.log" 2>&1 &
  MODEL_PID=$!
  trap 'kill "$MODEL_PID" 2>/dev/null || true' EXIT INT TERM
  tries=0
  until curl -fsS --max-time 1 http://127.0.0.1:11465/api/tags >/dev/null 2>&1; do
    tries=$((tries+1))
    if [ "$tries" -gt 40 ]; then
      echo "本机模型进程尚未就绪，可检查 $MODEL_ROOT/respace-ollama.log。离线手动演示仍可用。"
      exit 1
    fi
    sleep 0.25
  done
fi
npm start
