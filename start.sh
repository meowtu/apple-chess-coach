#!/bin/zsh
cd "$(dirname "$0")"
exec ./.venv/bin/python app_desktop.py "$@"
