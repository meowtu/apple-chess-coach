#!/bin/zsh
cd "$(dirname "$0")"
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "localhost")
PORT="${PORT:-8765}"
echo "====================================================="
echo "  Apple Chess Coach — Web App for iPhone & Browser"
echo "  Open on iPhone (same Wi-Fi): http://${IP}:${PORT}"
echo "  v2 (Special Effects):        http://${IP}:${PORT}/v2"
echo "  Tip: In iPhone Safari tap Share -> Add to Home Screen!"
echo "====================================================="
exec ./.venv/bin/uvicorn backend.server:app --host 0.0.0.0 --port "$PORT"
