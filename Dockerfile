# --- 1) Frontend build ---
FROM node:24-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- 2) Backend + statik frontend (bitta servis, bitta domen: CORS va cookie muammosiz) ---
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend/app ./app
COPY --from=web /web/dist ./static

ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 PORT=8000
EXPOSE 8000
# --proxy-headers: Northflank ingress ortida https/IP to'g'ri aniqlansin
# ws-ping: ESP32 WiFi'dan jimgina uzilsa, server ~20 s ichida oflayn deb belgilaydi
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*' --ws-ping-interval 10 --ws-ping-timeout 10"]
