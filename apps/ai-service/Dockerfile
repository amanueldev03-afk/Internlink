# Production Dockerfile for apps/ai-service (build context: apps/ai-service)
# Build: docker build -t internlink-ai-service apps/ai-service

FROM python:3.12-slim AS runner
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8000

RUN groupadd --system --gid 1001 internlink && \
    useradd --system --uid 1001 --gid internlink internlink

COPY requirements.txt ./
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY --chown=internlink:internlink app ./app

USER internlink
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import os, urllib.request; p = os.getenv('PORT', '8000'); r = urllib.request.urlopen(f'http://127.0.0.1:{p}/health', timeout=4); assert r.status == 200"

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]

