"""Unit tests verifying Aegis CAAT scoring, inheritance, dual staleness, blindspot alignment, RBC waiver, OSCAL quarantine, and hash-chained audit ledger."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.database import AegisRepository
from app.doc_pipeline import ingest_uploaded_document
from app.oscal import compile_oscal_assessment_results, validate_oscal_strict
from app.scoring import evaluate_document_freshness
from app.seed_data import CONTROLS


def test_programme_inheritance_and_smart_triage(tmp_path):
    r = AegisRepository(db_path=tmp_path / "test.db")
    bowman = r.get_system("SYS-LAND-02")
    assert bowman is not None
    metrics = r.compute_metrics_for_system(bowman)

    # Bowman inherits from PRG-MODCLOUD and applies MOD_CLOUD_OS + TACTICAL_EDGE
    assert metrics.inherited_verified_count >= 10
    assert metrics.auto_na_count >= 10
    assert metrics.applicable_count + metrics.auto_na_count == 108
    # Bowman must be flagged as Blindspot (high self-attested >= 75%, 9 CVEs, 2 active contradictions)
    assert metrics.self_attested_pct >= 75
    assert metrics.is_blindspot is True
    # Verified effective score must be strictly lower than inflated self-attested score!
    assert metrics.verified_effective_pct < metrics.self_attested_pct
    assert len(metrics.sbd_principles) == 7


def test_dual_staleness_calendar_and_arch_drift(tmp_path):
    r = AegisRepository(db_path=tmp_path / "test.db")
    bowman = r.get_system("SYS-LAND-02")
    assert bowman is not None
    docs = {d.id: d for d in r.list_documents(bowman.id, bowman.programme_id)}

    # HLD was issued 92d ago, arch changed 5d ago -> ARCH_DRIFT_STALE!
    f_hld, _, _ = evaluate_document_freshness(docs["DOC-LAND02-HLD"], bowman.last_architecture_change_at)
    assert f_hld == "ARCH_DRIFT_STALE"

    # ITHC expired 18 days ago -> EXPIRED!
    f_ithc, _, days_left = evaluate_document_freshness(docs["DOC-LAND02-ITHC"], bowman.last_architecture_change_at)
    assert f_ithc == "EXPIRED"
    assert days_left < 0


def test_strict_oscal_sanitization_and_quarantine(tmp_path):
    r = AegisRepository(db_path=tmp_path / "test.db")
    bowman = r.get_system("SYS-LAND-02")
    assert bowman is not None
    metrics = r.compute_metrics_for_system(bowman)
    resps = r.get_responses_for_system(bowman.id)
    docs = r.list_documents(bowman.id, bowman.programme_id)
    alerts = r.list_telemetry(bowman.id)

    clean = compile_oscal_assessment_results(bowman, metrics, resps, docs, alerts)
    val_clean = validate_oscal_strict(clean)
    assert val_clean["valid"] is True
    assert val_clean["verdict"] == "PASSED_CDS_PREFLIGHT"
    assert "unapproved-free-text-note" not in clean
    assert "raw-attachment-binary" not in clean
    assert clean["assessment-results"]["metadata"]["oscal-version"] == "1.1.2"
    assert clean["cryptographic-envelope"]["signature"].startswith("ed25519:")

    bad = compile_oscal_assessment_results(
        bowman, metrics, resps, docs, alerts,
        inject_free_text_violation=True,
        inject_binary_violation=True,
    )
    val_bad = validate_oscal_strict(bad)
    assert val_bad["valid"] is False
    assert val_bad["verdict"] == "QUARANTINED_STEP_D"
    assert len(val_bad["violations"]) >= 2


def test_document_ingestion_contradiction_detection(tmp_path):
    r = AegisRepository(db_path=tmp_path / "test.db")
    bowman = r.get_system("SYS-LAND-02")
    assert bowman is not None
    doc = ingest_uploaded_document(
        system=bowman,
        doc_type="HLD",
        title="Test HLD With NTLM Fallback",
        version="2.0",
        filename="test-hld.md",
        mime_type="text/markdown",
        uploaded_by="Maj R. Brooks",
        issued_at=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        expires_at=(datetime.now(timezone.utc) + timedelta(days=365)).strftime("%Y-%m-%dT%H:%M:%SZ"),
        content_text="# Section 4.3 Authentication\nPortal supports PKI smartcard MFA with temporary NTLM fallback enabled for legacy tablets.",
        content_base64=None,
        controls=CONTROLS,
        responses=r.get_responses_for_system(bowman.id),
        alerts=r.list_telemetry(bowman.id),
    )
    assert doc.freshness_status == "CURRENT"
    assert any(g.status == "CONTRADICTORY" and g.control_id == "Q3.4" for g in doc.gap_findings)


def test_audit_chain_cryptographic_integrity(tmp_path):
    r = AegisRepository(db_path=tmp_path / "test.db")
    assert r.verify_audit_chain() is True
