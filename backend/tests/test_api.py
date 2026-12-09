"""FastAPI end-to-end tests covering ABAC, Separation of Duties, Provenance Guard,
Classification Hygiene, Immutable Snapshots, 1-Click Assessor Dispatch, and RBC Discrepancy Waiver."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_bootstrap():
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert body["audit_chain_valid"] is True

    boot = client.get("/api/v1/bootstrap", headers={"X-Aegis-Persona": "usr-davies"})
    assert boot.status_code == 200
    # SME Davies must see active delegations in My Delegations!
    assert len(boot.json()["my_delegations"]) >= 2


def test_separation_of_duties_and_abac():
    # 1LA Assessor CANNOT edit Delivery Team control answers (fixes uk-defence-cyber bug!)
    r_sod = client.patch(
        "/api/v1/systems/SYS-LAND-02/controls/Q3.4",
        headers={"X-Aegis-Persona": "usr-jenkins"},
        json={"claim_status": "NON_COMPLIANT", "answer_text": "Assessor attempt"},
    )
    assert r_sod.status_code == 403

    # Delivery Lead CANNOT dispatch Assessor packs or sign SRO SoA
    r_disp = client.post(
        "/api/v1/assessor/reviews/REV-LAND02-V2/dispatch",
        headers={"X-Aegis-Persona": "usr-brooks"},
        json={"assessor_decision": "approved"},
    )
    assert r_disp.status_code == 403

    # Maritime SRO CANNOT read Land-only Bowman OS (ABAC compartment/ownership enforcement)
    r_abac = client.get(
        "/api/v1/systems/SYS-LAND-02",
        headers={"X-Aegis-Persona": "usr-sro-maritime"},
    )
    assert r_abac.status_code == 403


def test_classification_hygiene_and_provenance_guard():
    # Pasting SECRET // UK EYES ONLY must be blocked with HTTP 422!
    r_sec = client.patch(
        "/api/v1/systems/SYS-LAND-02/controls/Q1.1",
        headers={"X-Aegis-Persona": "usr-brooks"},
        json={"answer_text": "Classified SECRET // UK EYES ONLY subnet 10.99.0.0/16"},
    )
    assert r_sec.status_code == 422
    assert r_sec.json()["code"] == "CLASSIFICATION_HYGIENE_BLOCK"

    # Provenance Guard: AI auto-draft cannot silently overwrite a confirmed control (HTTP 409)
    r_prov = client.patch(
        "/api/v1/systems/SYS-LAND-02/controls/Q3.4",
        headers={"X-Aegis-Persona": "usr-brooks"},
        json={"answer_text": "Silent overwrite attempt", "provenance": "auto-drafted"},
    )
    assert r_prov.status_code == 409


def test_closed_loop_assessor_dispatch_and_sro_rbc_waiver():
    # Reset clean seed before mutating workflow test
    client.post("/api/v1/admin/reset-seed")

    # 1. Assessor 1-Click Dispatch pushes remediation tasks into Project Lead workspace
    disp = client.post(
        "/api/v1/assessor/reviews/REV-LAND02-V2/dispatch",
        headers={"X-Aegis-Persona": "usr-jenkins"},
        json={"assessor_decision": "returned", "notify_channels": ["WORKSPACE", "EMAIL", "TEAMS"]},
    )
    assert disp.status_code == 200
    assert disp.json()["dispatched_tasks_count"] >= 3

    # Verify tasks now appear in Delivery Lead's workspace detail!
    detail = client.get(
        "/api/v1/systems/SYS-LAND-02",
        headers={"X-Aegis-Persona": "usr-brooks"},
    )
    assert detail.status_code == 200
    assert len(detail.json()["remediation_tasks"]) >= 3

    # 2. SRO approves time-bound Risk Balance Case (RBC-2026-041) waiving TEL-002
    before_disc = detail.json()["metrics"]["unresolved_discrepancies"]
    rbc_ok = client.post(
        "/api/v1/governance/rbc/RBC-2026-041/approve",
        headers={"X-Aegis-Persona": "usr-sro-land"},
    )
    assert rbc_ok.status_code == 200
    after_metrics = rbc_ok.json()["metrics"]
    assert after_metrics["waived_discrepancies"] >= 1
    assert after_metrics["unresolved_discrepancies"] < before_disc

    # Restore clean seed at end
    client.post("/api/v1/admin/reset-seed")
