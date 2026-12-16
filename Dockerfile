FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app:/app/backend/aliceblue \
    IWSM_ENV=production \
    IWSM_DATA_DIR=/tmp/iwsm-data \
    IWSM_MARKET_DATA_PROVIDER=hybrid \
    IWSM_PUBLIC_LIVE_NSE=1 \
    ALICEBLUE_REFRESH_SECONDS=1 \
    IWSM_ALLOWED_ORIGINS=https://dragodev-ai.github.io

WORKDIR /app

COPY backend/aliceblue/requirements.txt /app/backend/aliceblue/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/aliceblue/requirements.txt

COPY backend /app/backend

RUN mkdir -p /tmp/iwsm-data

EXPOSE 4180

CMD ["sh", "-c", "uvicorn alice_service:build --factory --host 0.0.0.0 --port ${PORT:-4180} --workers 1 --proxy-headers"]
