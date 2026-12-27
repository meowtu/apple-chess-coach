FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends curl tar && rm -rf /var/lib/apt/lists/*

# Download official Stockfish 19 Linux x86-64 binary for cloud web deployment
RUN mkdir -p /app/engines && \
    curl -sL "https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-linux-x86-64-universal.tar.gz" -o /tmp/sf.tar.gz && \
    tar -xzf /tmp/sf.tar.gz -C /tmp && \
    SF_BIN=$(find /tmp/stockfish -type f -name "stockfish*" ! -name "*.txt" ! -name "*.md" | head -n 1) && \
    cp "$SF_BIN" /app/engines/stockfish-linux-x86-64 && \
    chmod +x /app/engines/stockfish-linux-x86-64 && \
    rm -rf /tmp/sf.tar.gz /tmp/stockfish

COPY requirements.txt /app/
RUN pip install --no-cache-dir fastapi uvicorn python-chess numpy pydantic

COPY backend /app/backend
COPY static /app/static
COPY data/applenet_weights.npz data/applenet_meta.json /app/data/

ENV PORT=7860
EXPOSE 7860
CMD ["sh", "-c", "uvicorn backend.server:app --host 0.0.0.0 --port ${PORT:-7860}"]
