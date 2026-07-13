#!/bin/bash
set -Eeuo pipefail


PORT="${PORT:-5001}"
DEV_HOST="${DEV_HOST:-0.0.0.0}"
COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
DEPLOY_RUN_PORT="${PORT}"


cd "${COZE_WORKSPACE_PATH}"

kill_port_if_listening() {
    local pids
    pids=$(lsof -tiTCP:"${DEPLOY_RUN_PORT}" -sTCP:LISTEN 2>/dev/null | paste -sd' ' - || true)
    if [[ -z "${pids}" ]]; then
      echo "Port ${DEPLOY_RUN_PORT} is free."
      return
    fi
    echo "Port ${DEPLOY_RUN_PORT} in use by PIDs: ${pids} (SIGKILL)"
    echo "${pids}" | xargs -I {} kill -9 {}
    sleep 1
    pids=$(lsof -tiTCP:"${DEPLOY_RUN_PORT}" -sTCP:LISTEN 2>/dev/null | paste -sd' ' - || true)
    if [[ -n "${pids}" ]]; then
      echo "Warning: port ${DEPLOY_RUN_PORT} still busy after SIGKILL, PIDs: ${pids}"
    else
      echo "Port ${DEPLOY_RUN_PORT} cleared."
    fi
}

echo "Clearing port ${PORT} before start."
kill_port_if_listening
LAN_IP="$(ifconfig 2>/dev/null | awk '/inet / && $2 !~ /^127\./ && $2 !~ /^169\.254\./ {print $2; exit}')"

echo "Starting Next.js dev server on 0.0.0.0:${PORT} with webpack..."
echo "Local preview: http://127.0.0.1:${PORT}"
if [[ -n "${LAN_IP}" ]]; then
  echo "LAN preview:   http://${LAN_IP}:${PORT}"
fi

NEXT_DISABLE_DEVTOOLS=1 pnpm exec next dev --webpack --port "${PORT}" --hostname "${DEV_HOST}"
