# NutriFlow API (FastAPI). Built and run by deploy/docker-compose.yml.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# Run as a non-root user; it must own /app so the catalog seed can download into data/raw.
# data/raw is created here (it is excluded from the build) so the usda_raw volume mounted
# on it starts out owned by this user instead of root.
RUN useradd --create-home --uid 1000 nutriflow && mkdir -p /app/data/raw && chown -R nutriflow /app
USER nutriflow

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health', timeout=4)"

# Apply pending migrations, then start the API.
# One worker on purpose: revoked tokens and rate-limit counters are kept in memory
# (see AGENTS.md "Known issues"), so several workers would each have their own copy.
# --proxy-headers: take the real client IP from Caddy's X-Forwarded-For, so rate limits
# are per user. Safe because the API port is only reachable inside the Docker network.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1 --proxy-headers --forwarded-allow-ips='*'"]
