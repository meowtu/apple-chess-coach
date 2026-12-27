"""
Native macOS Desktop + Public iPhone HTTPS Web Launcher for Apple Chess Coach.
- Starts FastAPI + Stockfish 19 NNUE + AppleNet on 0.0.0.0:8765 (LAN + local)
- Automatically starts a Cloudflare Quick Tunnel (https://*.trycloudflare.com) so iPhone works outside home on 4G/5G!
- Opens native macOS desktop window via pywebview (with browser fallback).
"""
from __future__ import annotations

import argparse
import atexit
import re
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path
import uvicorn

from backend.server import app, set_public_url

BASE_DIR = Path(__file__).resolve().parent


def find_free_port(preferred: int = 8765) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(("127.0.0.1", preferred)) != 0:
            return preferred
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def wait_for_server(port: int, timeout: float = 10.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                return True
        time.sleep(0.1)
    return False


def start_cloudflare_tunnel(port: int) -> None:
    """
    Start a resilient Cloudflare Quick Tunnel over TCP HTTP/2 (avoids flaky UDP/QUIC drops
    on home Wi-Fi that cause 'Cloudflare Tunnel error') with an automatic reconnect watchdog!
    """
    cf_bin = BASE_DIR / "engines" / "cloudflared"
    if not cf_bin.exists():
        return

    url_re = re.compile(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com")
    url_file = BASE_DIR / "data" / "public_url.txt"
    url_file.parent.mkdir(parents=True, exist_ok=True)
    stop_event = threading.Event()
    proc_holder: list[subprocess.Popen] = []

    def _cleanup() -> None:
        stop_event.set()
        for p in proc_holder:
            try:
                p.terminate()
            except Exception:
                pass

    atexit.register(_cleanup)

    def _watchdog() -> None:
        while not stop_event.is_set():
            try:
                proc = subprocess.Popen(
                    [
                        str(cf_bin),
                        "tunnel",
                        "--protocol", "http2",
                        "--edge-ip-version", "4",
                        "--url", f"http://127.0.0.1:{port}",
                        "--no-autoupdate",
                    ],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    bufsize=1,
                )
                proc_holder.clear()
                proc_holder.append(proc)
                if proc.stdout:
                    for line in proc.stdout:
                        m = url_re.search(line)
                        if m:
                            pub_url = m.group(0)
                            set_public_url(pub_url)
                            try:
                                url_file.write_text(pub_url, encoding="utf-8")
                            except Exception:
                                pass
                            print(f"🌍 Публичная HTTPS-ссылка (HTTP/2): {pub_url}", flush=True)
                proc.wait()
            except Exception:
                pass
            if not stop_event.is_set():
                time.sleep(3)

    threading.Thread(target=_watchdog, daemon=True).start()


def main() -> None:
    parser = argparse.ArgumentParser(description="Apple Chess Coach Desktop & Mobile Web App")
    parser.add_argument("--browser", action="store_true", help="Open in default web browser instead of native window")
    parser.add_argument("--headless", action="store_true", help="Run web server + public tunnel without opening GUI window")
    parser.add_argument("--no-tunnel", action="store_true", help="Disable Cloudflare public tunnel")
    parser.add_argument("--port", type=int, default=8765, help="Preferred local port")
    args = parser.parse_args()

    port = find_free_port(args.port)
    url = f"http://127.0.0.1:{port}"

    config = uvicorn.Config(app, host="0.0.0.0", port=port, log_level="warning")
    server = uvicorn.Server(config)
    server_thread = threading.Thread(target=server.run, daemon=True)
    server_thread.start()

    if not wait_for_server(port):
        print("Не удалось запустить локальный сервер Apple Chess Coach.", file=sys.stderr)
        sys.exit(1)

    print(f"🍎 Apple Chess Coach запущен на {url}", flush=True)

    if not args.no_tunnel:
        start_cloudflare_tunnel(port)

    if args.headless:
        try:
            while server_thread.is_alive():
                time.sleep(0.5)
        except KeyboardInterrupt:
            pass
        return

    if args.browser:
        webbrowser.open(url)
        try:
            while server_thread.is_alive():
                time.sleep(0.5)
        except KeyboardInterrupt:
            pass
        return

    try:
        import webview

        webview.create_window(
            title="🍎 Apple Chess Coach — Stockfish 19 NNUE + AppleNet",
            url=url,
            width=1280,
            height=840,
            min_size=(1024, 700),
            background_color="#1b1917",
        )
        webview.start()
    except Exception as exc:
        print(f"Не удалось открыть нативное окно ({exc}), открываю в браузере...", file=sys.stderr)
        webbrowser.open(url)
        try:
            while server_thread.is_alive():
                time.sleep(0.5)
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
