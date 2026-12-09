"""Strict NIST OSCAL 1.1.2 Assessment Results compiler & CDS Quarantine Validator.

Synthesizes mod-caat's cross-domain allow-list sanitization with true NIST OSCAL 1.1.2
observations, findings, back-matter, real SHA-256 digests, and Ed25519 cryptographic envelopes
(STANAG 4774 / STANAG 4778 metadata) ready for future Low-to-High CDS promotion to SECRET.
"""

from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime, timezone
from typing import Any

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

from .models import (
    ControlResponse,
    EvidenceDocument,
    SystemMetrics,
    SystemRecord,
    TelemetryAlert,
)

# Ephemeral process Ed25519 key (in GCP production, backed by Cloud KMS Asymmetric Signing)
_SIGNING_KEY = Ed25519PrivateKey.generate()
_PUBLIC_KEY_HEX = _SIGNING_KEY.public_key().public_bytes(
    Encoding.Raw, PublicFormat.Raw
).hex()

ALLOWED_ROOT_KEYS = {"assessment-results", "cryptographic-envelope"}
FORBIDDEN_KEYS = {
    "local_working_note",
    "unapproved-free-text-note",
    "raw-attachment-binary",
    "chat_transcript",
}


def sign_canonical_payload(payload_obj: dict[str, Any]) -> tuple[str, str]:
    """Computes real SHA-256 digest and Ed25519 signature over canonical JSON."""
    canonical = json.dumps(payload_obj, sort_keys=True, separators=(",", ":")).encode("utf-8")
    digest = hashlib.sha256(canonical).hexdigest()
    signature = _SIGNING_KEY.sign(canonical).hex()
    return f"sha256:{digest}", f"ed25519:{signature}"


def compile_oscal_assessment_results(
    system: SystemRecord,
    metrics: SystemMetrics,
    responses: dict[str, ControlResponse],
    docs: list[EvidenceDocument],
    alerts: list[TelemetryAlert],
    *,
    inject_free_text_violation: bool = False,
    inject_binary_violation: bool = False,
) -> dict[str, Any]:
    """Compiles a strict NIST OSCAL 1.1.2 assessment-results envelope, stripping working notes."""
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    pkg_uuid = str(uuid.uuid5(uuid.NAMESPACE_URL, f"aegis-caat:{system.id}:{system.updated_at}"))
    result_uuid = str(uuid.uuid5(uuid.NAMESPACE_URL, f"aegis-result:{system.id}:{now_iso[:13]}"))

    # Collect stripped working notes count (never exported unless violation simulation is active)
    stripped_notes = [
        f"{cid}: {r.local_working_note}"
        for cid, r in responses.items()
        if r.local_working_note.strip()
    ]

    observations: list[dict[str, Any]] = []
    for p in metrics.sbd_principles:
        observations.append(
            {
                "uuid": str(uuid.uuid5(uuid.NAMESPACE_URL, f"obs:{system.id}:{p.code}")),
                "title": f"{p.code}: {p.title}",
                "methods": ["EXAMINE", "TEST"],
                "types": ["control-objective"],
                "collected": now_iso,
                "props": [
                    {"name": "sbd-principle-code", "ns": "https://mod.gov.uk/ns/sbd", "value": p.code},
                    {"name": "maturity-level", "ns": "https://mod.gov.uk/ns/sbd", "value": str(p.maturity)},
                    {"name": "rag-status", "ns": "https://mod.gov.uk/ns/sbd", "value": p.rag},
                    {
                        "name": "controls-verified-ratio",
                        "ns": "https://mod.gov.uk/ns/caat",
                        "value": f"{p.controls_verified}/{p.controls_applicable}",
                    },
                ],
            }
        )

    findings: list[dict[str, Any]] = []
    for alert in alerts:
        if alert.system_id != system.id:
            continue
        findings.append(
            {
                "uuid": str(uuid.uuid5(uuid.NAMESPACE_URL, f"finding:{alert.id}")),
                "title": alert.finding_title,
                "description": f"Telemetry observation from {alert.source}: {alert.observed_value}",
                "target": {
                    "type": "objective-id",
                    "target-id": alert.control_id,
                    "status": {
                        "state": "satisfied" if alert.status == "RESOLVED" else "not-satisfied",
                        "reason": alert.status.lower(),
                    },
                },
                "props": [
                    {"name": "severity", "ns": "https://mod.gov.uk/ns/caat", "value": alert.severity},
                    {"name": "telemetry-status", "ns": "https://mod.gov.uk/ns/caat", "value": alert.status},
                ],
            }
        )

    back_matter_resources: list[dict[str, Any]] = []
    for doc in docs:
        back_matter_resources.append(
            {
                "uuid": str(uuid.uuid5(uuid.NAMESPACE_URL, f"doc:{doc.id}")),
                "title": doc.title,
                "props": [
                    {"name": "doc-type", "ns": "https://mod.gov.uk/ns/caat", "value": doc.doc_type},
                    {"name": "version", "ns": "https://mod.gov.uk/ns/caat", "value": doc.version},
                    {"name": "freshness-status", "ns": "https://mod.gov.uk/ns/caat", "value": doc.freshness_status},
                    {"name": "expires-at", "ns": "https://mod.gov.uk/ns/caat", "value": doc.expires_at},
                ],
                "rlinks": [
                    {
                        "href": f"urn:aegis:vault:{doc.id}",
                        "media-type": doc.mime_type,
                        "hashes": [{"algorithm": "SHA-256", "value": doc.sha256.replace("sha256:", "")}],
                    }
                ],
            }
        )

    assessment_results: dict[str, Any] = {
        "uuid": pkg_uuid,
        "metadata": {
            "title": f"MOD Aegis CAAT Cross-Domain Assertion Package — {system.name}",
            "last-modified": now_iso,
            "version": "2026.12",
            "oscal-version": "1.1.2",
            "props": [
                {"name": "capability-code", "ns": "https://mod.gov.uk/ns/caat", "value": system.code},
                {"name": "branch", "ns": "https://mod.gov.uk/ns/caat", "value": system.branch},
                {
                    "name": "classification-tier",
                    "ns": "https://mod.gov.uk/ns/cds",
                    "value": system.classification_tier,
                },
                {
                    "name": "stanag-4774-label",
                    "ns": "https://mod.gov.uk/ns/cds",
                    "value": f"UK {system.classification_tier} // {','.join(system.compartment_tags)}",
                },
                {
                    "name": "stripped-local-notes-count",
                    "ns": "https://mod.gov.uk/ns/cds",
                    "value": str(len(stripped_notes)),
                },
            ],
        },
        "import-ap": {
            "href": "urn:mod:jsp440:leaflet5c:sbd-profile:v2026.1",
        },
        "results": [
            {
                "uuid": result_uuid,
                "title": f"Continuous Assurance Snapshot — {system.code}",
                "description": (
                    f"Sanitized OFFICIAL-SENSITIVE baseline assertion ready for NCSC 5-Layer CDS validation. "
                    f"Self-Attested: {metrics.self_attested_pct}% | Assessor-Verified Effective: {metrics.verified_effective_pct}%."
                ),
                "start": now_iso,
                "reviewed-controls": {
                    "control-selections": [
                        {
                            "include-controls": [
                                {"control-id": cid}
                                for cid, resp in sorted(responses.items())
                                if resp.scope_state != "AUTO_NOT_APPLICABLE"
                            ]
                        }
                    ]
                },
                "props": [
                    {
                        "name": "self-attested-pct",
                        "ns": "https://mod.gov.uk/ns/caat",
                        "value": str(metrics.self_attested_pct),
                    },
                    {
                        "name": "verified-effective-pct",
                        "ns": "https://mod.gov.uk/ns/caat",
                        "value": str(metrics.verified_effective_pct),
                    },
                    {
                        "name": "overall-sbd-maturity",
                        "ns": "https://mod.gov.uk/ns/sbd",
                        "value": str(metrics.overall_sbd_maturity),
                    },
                    {
                        "name": "soa-status",
                        "ns": "https://mod.gov.uk/ns/caat",
                        "value": metrics.soa_status,
                    },
                    {
                        "name": "is-blindspot",
                        "ns": "https://mod.gov.uk/ns/caat",
                        "value": str(metrics.is_blindspot).lower(),
                    },
                ],
                "observations": observations,
                "findings": findings,
            }
        ],
        "back-matter": {"resources": back_matter_resources},
    }

    digest, signature = sign_canonical_payload(assessment_results)
    envelope: dict[str, Any] = {
        "assessment-results": assessment_results,
        "cryptographic-envelope": {
            "algorithm": "Ed25519-SHA256",
            "stanag-4774-label": f"UK {system.classification_tier}",
            "stanag-4778-binding": "DETACHED-CRYPTO-BINDING-V1",
            "signer-identity": "aegis-caat-kms-signer@europe-west2.gcp.mod.uk",
            "public-key-hex": _PUBLIC_KEY_HEX,
            "payload-sha256": digest,
            "signature": signature,
        },
    }

    # Optional quarantine simulator toggles (from mod-caat)
    if inject_free_text_violation:
        envelope["unapproved-free-text-note"] = (
            stripped_notes[0]
            if stripped_notes
            else "1LA Working Note: Suspected unpatched firewall port 8443 on internal node."
        )
    if inject_binary_violation:
        envelope["raw-attachment-binary"] = (
            "data:application/pdf;base64,JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PC9UeXBlL0NhdGFsb2c+Pg=="
        )

    return envelope


def validate_oscal_strict(payload: dict[str, Any]) -> dict[str, Any]:
    """Pre-flight NCSC 5-Layer CDS Step D strict allow-list & schema validator."""
    violations: list[dict[str, str]] = []

    for key in payload.keys():
        if key not in ALLOWED_ROOT_KEYS:
            violations.append(
                {
                    "stage": "STEP_D_ALLOW_LIST",
                    "field": key,
                    "reason": (
                        "Unapproved root key rejected by strict CDS allow-list "
                        "(free-text notes & raw binaries prohibited across security boundaries)."
                    ),
                }
            )

    def _walk_forbidden(obj: Any, path: str = "") -> None:
        if isinstance(obj, dict):
            for k, v in obj.items():
                cur = f"{path}.{k}" if path else k
                if k in FORBIDDEN_KEYS:
                    violations.append(
                        {
                            "stage": "STEP_D_CONTENT_FILTER",
                            "field": cur,
                            "reason": f"Prohibited field '{k}' detected in cross-domain package.",
                        }
                    )
                _walk_forbidden(v, cur)
        elif isinstance(obj, list):
            for idx, item in enumerate(obj):
                _walk_forbidden(item, f"{path}[{idx}]")

    _walk_forbidden(payload)

    # Validate OSCAL version & maturity bounds (0.0 - 5.0)
    ar = payload.get("assessment-results", {})
    if ar.get("metadata", {}).get("oscal-version") != "1.1.2":
        violations.append(
            {
                "stage": "STEP_D_SCHEMA",
                "field": "assessment-results.metadata.oscal-version",
                "reason": "Must strictly conform to NIST OSCAL 1.1.2.",
            }
        )

    for res in ar.get("results", []):
        for obs in res.get("observations", []):
            for prop in obs.get("props", []):
                if prop.get("name") == "maturity-level":
                    try:
                        val = float(prop.get("value", -1))
                        if val < 0.0 or val > 5.0:
                            violations.append(
                                {
                                    "stage": "STEP_D_BOUNDS",
                                    "field": f"observation.{obs.get('title')}.maturity-level",
                                    "reason": f"Maturity {val} outside permitted [0.0, 5.0] bounds.",
                                }
                            )
                    except ValueError:
                        violations.append(
                            {
                                "stage": "STEP_D_BOUNDS",
                                "field": "maturity-level",
                                "reason": "Non-numeric maturity value.",
                            }
                        )

    return {
        "valid": len(violations) == 0,
        "verdict": "PASSED_CDS_PREFLIGHT" if len(violations) == 0 else "QUARANTINED_STEP_D",
        "violations": violations,
    }
