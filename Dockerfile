# =============================================================================
# Stage 1: Build React 19 + Tailwind v4 SPA
# =============================================================================
FROM node:22-slim AS frontend-builder
WORKDIR /build/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# =============================================================================
# Stage 2: Production Python 3.12 + FastAPI + Google ADK Runtime (Cloud Run)
# =============================================================================
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080 \
    GOOGLE_GENAI_USE_VERTEXAI=true \
    GOOGLE_CLOUD_LOCATION=europe-west2 \
    AEGIS_FRONTEND_DIST=/app/frontend/dist

WORKDIR /app

# Install uv for deterministic fast dependency install
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

COPY backend/pyproject.toml backend/uv.lock /app/backend/
COPY backend/app /app/backend/app
WORKDIR /app/backend
RUN uv sync --frozen --no-dev --no-editable

COPY --from=frontend-builder /build/frontend/dist /app/frontend/dist

# Non-root container user for defence hardening
RUN useradd --create-home --uid 10001 aegis && \
    mkdir -p /app/backend/data/uploads && \
    chown -R aegis:aegis /app
USER aegis

EXPOSE 8080

CMD ["sh", "-c", "/app/backend/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080}"]
