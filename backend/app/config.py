"""Runtime configuration for Aegis CAAT (Cloud Run & local development)."""

from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = Path(os.getenv("AEGIS_DB_PATH", str(DATA_DIR / "aegis_caat.db")))
UPLOADS_DIR = Path(os.getenv("AEGIS_UPLOADS_DIR", str(DATA_DIR / "uploads")))
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

FRONTEND_DIST_DIR = Path(
    os.getenv("AEGIS_FRONTEND_DIST", str(BASE_DIR.parent / "frontend" / "dist"))
)

# GCP / Vertex AI configuration (London sovereign region default)
GCP_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "naddaichack26lon-649")
GCP_LOCATION = os.getenv("GOOGLE_CLOUD_LOCATION", "europe-west2")
USE_VERTEX_AI = os.getenv("GOOGLE_GENAI_USE_VERTEXAI", "true").lower() == "true"

# Verified Vertex AI Gemini models actively served in europe-west2 (London)
VERTEX_FLASH_MODEL = os.getenv("AEGIS_FLASH_MODEL", "gemini-3.5-flash")
VERTEX_PRO_MODEL = os.getenv("AEGIS_PRO_MODEL", "gemini-3.5-flash")

# Cloud Run listens on PORT (defaults to 8080)
PORT = int(os.getenv("PORT", "8080"))

# Document Freshness TTL rules (days)
DOC_TTL_DAYS: dict[str, int] = {
    "ITHC": 365,
    "SOA": 365,
    "RBC": 180,
    "SBOM": 30,
    "DPIA": 545,
    "HLD": 545,
    "LLD": 365,
    "DR_PLAN": 365,
    "SAFETY_CASE": 365,
    "POLICY": 730,
}

# Architecture-sensitive doc types flagged ARCH_DRIFT_STALE when system topology changes
ARCH_SENSITIVE_DOC_TYPES = {"HLD", "LLD", "ITHC", "DPIA", "SAFETY_CASE"}

# Classification hygiene patterns (Model Armor / guardrail enforcement)
FORBIDDEN_CLASSIFICATION_MARKINGS = (
    "TOP SECRET",
    "UK TOP SECRET",
    "STRAP",
    "SECRET // UK EYES ONLY",
    "UK SECRET",
)
