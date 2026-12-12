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

# Run as a non-root user; it must own /app so the catalog seed can download into data/raw
# and the translation models into data/mt. Both folders are created here (they are excluded
# from the build) so the volumes mounted on them start out owned by this user, not root.
RUN useradd --create-home --uid 1000 nutriflow && mkdir -p /app/data/raw /app/data/mt && chown -R nutriflow /app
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
