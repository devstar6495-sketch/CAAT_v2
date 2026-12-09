"""Multimodal Document Ingestion, Section-Aware Chunking & Clause-Level Gap Evaluator.

Handles PDF (via pypdf), plain text/Markdown, and CycloneDX 1.6 JSON SBOMs.
Produces structure-aware chunks with page numbers & section headings, maps evidence
against applicable UK MOD controls & policy clauses, and supports guided drafting.
"""

from __future__ import annotations

import base64
import hashlib
import io
import json
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from pypdf import PdfReader

from .config import DOC_TTL_DAYS
from .models import (
    ControlDef,
    ControlResponse,
    DocType,
    DocumentChunk,
    DocumentGapFinding,
    EvidenceDocument,
    SystemRecord,
    TelemetryAlert,
)
from .scoring import evaluate_document_freshness

STOP_WORDS = {
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
    "have", "has", "must", "all", "not", "into", "over", "under", "within", "via",
    "per", "any", "system", "data", "security", "control", "controls", "policy",
}


def extract_pages_from_upload(
    filename: str,
    mime_type: str,
    content_text: Optional[str] = None,
    content_base64: Optional[str] = None,
) -> tuple[list[tuple[int, str]], str]:
    """Extracts (page_number, text) tuples and computes SHA-256 over raw bytes/text."""
    raw_bytes: bytes = b""
    if content_base64:
        b64_clean = content_base64.split(",", 1)[-1]
        raw_bytes = base64.b64decode(b64_clean)
    elif content_text:
        raw_bytes = content_text.encode("utf-8")

    sha_digest = f"sha256:{hashlib.sha256(raw_bytes).hexdigest()}"

    # PDF parsing via pypdf
    if filename.lower().endswith(".pdf") or mime_type == "application/pdf":
        if raw_bytes:
            try:
                reader = PdfReader(io.BytesIO(raw_bytes))
                pages: list[tuple[int, str]] = []
                for idx, page in enumerate(reader.pages, start=1):
                    txt = (page.extract_text() or "").strip()
                    if txt:
                        pages.append((idx, txt))
                if pages:
                    return pages, sha_digest
            except Exception:
                pass

    text = content_text if content_text is not None else raw_bytes.decode("utf-8", errors="ignore")

    # CycloneDX JSON SBOM structured summary extraction
    if filename.lower().endswith(".json") or mime_type == "application/json":
        try:
            obj = json.loads(text)
            if obj.get("bomFormat") == "CycloneDX" or "components" in obj:
                comps = obj.get("components", [])
                vulns = obj.get("vulnerabilities", [])
                crit = [v for v in vulns if str(v.get("severity", "")).upper() in ("CRITICAL", "HIGH")]
                summary = (
                    f"CycloneDX SBOM ({obj.get('specVersion', '1.6')}) · "
                    f"Components: {len(comps)} · Vulnerabilities: {len(vulns)} "
                    f"(Critical/High: {len(crit)}).\n"
                    f"Sample packages: {', '.join(str(c.get('name', 'pkg')) for c in comps[:12])}."
                )
                return [(1, summary)], sha_digest
        except Exception:
            pass

    if not text.strip():
        text = f"Uploaded artefact {filename} ({mime_type}) — awaiting full OCR indexing."

    # Split synthetic page markers or fallback to ~1800-char logical pages
    if "\f" in text:
        return [(i + 1, p.strip()) for i, p in enumerate(text.split("\f")) if p.strip()], sha_digest

    pages_out: list[tuple[int, str]] = []
    chunk_size = 1800
    for i in range(0, len(text), chunk_size):
        pages_out.append(((i // chunk_size) + 1, text[i : i + chunk_size].strip()))
    return pages_out, sha_digest


def chunk_pages_structured(doc_id: str, doc_type: str, pages: list[tuple[int, str]]) -> list[DocumentChunk]:
    """Structure-aware chunker preserving headings, clause codes, and page numbers."""
    chunks: list[DocumentChunk] = []
    heading_re = re.compile(
        r"^(?:#{1,4}\s+|(?:\d+(?:\.\d+)*)\s+|(?:Section|Clause|Appendix|§)\s+[A-Z0-9.-]+[:\s-]*)(.+)$",
        re.IGNORECASE,
    )
    clause_re = re.compile(r"((?:JSP\s*\d+|NCSC\s*[A-Z]+|ISN[-\s]\d+/\d+|HLD|ITHC|DPIA|DR|§)\s*[A-Z0-9.-]*)", re.IGNORECASE)

    idx = 0
    for page_num, page_text in pages:
        paragraphs = [p.strip() for p in re.split(r"\n{2,}", page_text) if p.strip()]
        if not paragraphs:
            paragraphs = [page_text.strip()]
        current_heading = f"{doc_type} Page {page_num}"
        for para in paragraphs:
            first_line = para.splitlines()[0].strip()
            hm = heading_re.match(first_line)
            if hm:
                current_heading = first_line.lstrip("#").strip()[:96]
            cm = clause_re.search(para)
            clause_code = cm.group(1).strip() if cm else f"{doc_type} §{page_num}.{idx + 1}"
            cleaned = re.sub(r"\s+", " ", para).strip()
            if len(cleaned) < 12:
                continue
            chunks.append(
                DocumentChunk(
                    id=f"{doc_id}-chk-{idx + 1}",
                    document_id=doc_id,
                    chunk_index=idx,
                    page_number=page_num,
                    section_heading=current_heading,
                    clause_code=clause_code,
                    content=cleaned[:1600],
                )
            )
            idx += 1

    if not chunks:
        chunks.append(
            DocumentChunk(
                id=f"{doc_id}-chk-1",
                document_id=doc_id,
                chunk_index=0,
                page_number=1,
                section_heading=f"{doc_type} Summary",
                clause_code=f"{doc_type} §1",
                content="Document uploaded with minimal extractable prose.",
            )
        )
    return chunks


def _tokens(text: str) -> set[str]:
    return {
        w for w in re.findall(r"[a-z0-9]{3,}", text.lower()) if w not in STOP_WORDS
    }


def evaluate_document_gaps(
    doc: EvidenceDocument,
    system: SystemRecord,
    controls: list[ControlDef],
    responses: dict[str, ControlResponse],
    alerts: list[TelemetryAlert],
) -> tuple[int, list[DocumentGapFinding]]:
    """Deterministic + evidence-grounded clause-to-control gap evaluator.

    Checks:
    1. Relevant controls whose required_doc_types include doc.doc_type
    2. Keyword & clause overlap across indexed chunks (with exact page/section citations)
    3. Direct contradictions (e.g., NTLM fallback, unencrypted/plaintext, expired/unpatched mentions, or CySOC alerts)
    4. Document staleness (EXPIRED or ARCH_DRIFT_STALE)
    """
    relevant_controls = [
        c for c in controls
        if doc.doc_type in c.required_doc_types
        and responses.get(c.id, ControlResponse(system_id=system.id, control_id=c.id)).scope_state != "AUTO_NOT_APPLICABLE"
    ]
    if not relevant_controls:
        relevant_controls = [c for c in controls if c.weight == 3][:6]

    full_doc_lower = " ".join(ch.content.lower() for ch in doc.chunks)
    contradiction_patterns = [
        ("ntlm", "Q3.4", "Document mentions legacy NTLM fallback, violating JSP 604 §4.3 100% hardware PKI MFA."),
        ("password-only", "Q3.4", "Document references password-only fallback, violating MOD PKI MFA policy."),
        ("plaintext", "Q6.1", "Document references plaintext storage/transit, contradicting AES-256 / TLS 1.3 baseline."),
        ("not covered", "Q7.6", "Document explicitly states tactical/edge scope is not covered in this revision."),
        ("unpatched", "Q5.2", "Document notes unpatched vulnerabilities exceeding JSP 604 14-day critical patch SLA."),
    ]
    sys_alerts_by_ctrl = {a.control_id: a for a in alerts if a.system_id == system.id and a.status == "ACTIVE"}
    triggered_cids = {cid for kw, cid, _ in contradiction_patterns if kw in full_doc_lower} | set(sys_alerts_by_ctrl.keys())

    # Prioritize controls with active alerts/contradictions, then highest weight
    relevant_controls.sort(key=lambda c: (0 if c.id in triggered_cids else 1, -c.weight, c.id))
    target_controls = relevant_controls[:10]
    findings: list[DocumentGapFinding] = []
    sufficient_count = 0

    for ctrl in target_controls:
        ctrl_tokens = _tokens(f"{ctrl.title} {ctrl.prompt} {ctrl.guidance} {ctrl.reference}")
        best_chunk: Optional[DocumentChunk] = None
        best_overlap = 0
        for ch in doc.chunks:
            ov = len(ctrl_tokens & _tokens(f"{ch.section_heading} {ch.content}"))
            if ov > best_overlap:
                best_overlap = ov
                best_chunk = ch

        # Check explicit contradiction triggers or live telemetry contradiction
        contradiction_msg = None
        for kw, cid, msg in contradiction_patterns:
            if ctrl.id == cid and kw in full_doc_lower:
                contradiction_msg = msg
                break

        active_alert = sys_alerts_by_ctrl.get(ctrl.id)
        if contradiction_msg or (active_alert and best_overlap >= 2):
            findings.append(
                DocumentGapFinding(
                    control_id=ctrl.id,
                    control_title=ctrl.title,
                    policy_reference=ctrl.reference,
                    status="CONTRADICTORY",
                    severity="CRITICAL" if ctrl.weight == 3 else "HIGH",
                    summary=contradiction_msg or (
                        f"Evidence in {doc.filename} conflicts with live {active_alert.source} telemetry: {active_alert.finding_title}."
                    ),
                    cited_page=best_chunk.page_number if best_chunk else 1,
                    cited_section=best_chunk.section_heading if best_chunk else doc.doc_type,
                    recommendation=f"Resolve underlying defect for {ctrl.id} ({ctrl.reference}) and publish revised {doc.doc_type} with verification proof.",
                )
            )
            continue

        if best_overlap >= 3 and best_chunk is not None:
            sufficient_count += 1
        elif best_overlap >= 1 and best_chunk is not None:
            sufficient_count += 0.5  # type: ignore[operator]
            findings.append(
                DocumentGapFinding(
                    control_id=ctrl.id,
                    control_title=ctrl.title,
                    policy_reference=ctrl.reference,
                    status="PARTIAL",
                    severity="MEDIUM",
                    summary=(
                        f"{best_chunk.section_heading} (Page {best_chunk.page_number}) references {ctrl.title} "
                        f"but lacks full quantitative verification criteria required by {ctrl.reference}."
                    ),
                    cited_page=best_chunk.page_number,
                    cited_section=best_chunk.section_heading,
                    recommendation=f"Expand {best_chunk.section_heading} to explicitly document: {ctrl.guidance}",
                )
            )
        else:
            findings.append(
                DocumentGapFinding(
                    control_id=ctrl.id,
                    control_title=ctrl.title,
                    policy_reference=ctrl.reference,
                    status="MISSING",
                    severity="HIGH" if ctrl.weight == 3 else "MEDIUM",
                    summary=f"No verifiable evidence clause found in {doc.filename} addressing {ctrl.id} ({ctrl.title} — {ctrl.reference}).",
                    cited_page=None,
                    cited_section=None,
                    recommendation=f"Add a dedicated section covering {ctrl.title}: {ctrl.guidance}",
                )
            )

    # Freshness / Architecture-Drift check
    f_status, f_reason, days_left = evaluate_document_freshness(doc, system.last_architecture_change_at)
    doc.freshness_status = f_status
    doc.freshness_reason = f_reason
    doc.days_until_expiry = days_left

    if f_status in ("EXPIRED", "ARCH_DRIFT_STALE"):
        findings.insert(
            0,
            DocumentGapFinding(
                control_id=target_controls[0].id if target_controls else "Q1.2",
                control_title="Evidence Currency & Scope Alignment",
                policy_reference="JSP 604 §5.3 / JSP 440 L5C",
                status="MISSING",
                severity="CRITICAL",
                summary=f"Document freshness failure ({f_status}): {f_reason}.",
                cited_page=1,
                cited_section="Document Metadata / Issuance Date",
                recommendation=f"Reissue an updated {doc.doc_type} reflecting current system scope and upload the new version.",
            ),
        )

    base_score = round((sufficient_count / max(1, len(target_controls))) * 100)
    if f_status == "EXPIRED":
        base_score = min(base_score, 40)
    elif f_status == "ARCH_DRIFT_STALE":
        base_score = min(base_score, 58)
    gap_score = max(10, min(100, base_score))

    # Keep top 6 most severe findings for readability
    sev_order = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}
    findings.sort(key=lambda f: (sev_order[f.severity], f.control_id))
    return gap_score, findings[:6]


def ingest_uploaded_document(
    *,
    system: SystemRecord,
    doc_type: DocType,
    title: str,
    version: str,
    filename: str,
    mime_type: str,
    uploaded_by: str,
    issued_at: Optional[str],
    expires_at: Optional[str],
    content_text: Optional[str],
    content_base64: Optional[str],
    controls: list[ControlDef],
    responses: dict[str, ControlResponse],
    alerts: list[TelemetryAlert],
) -> EvidenceDocument:
    """End-to-end synchronous/worker ingestion producing an indexed, gap-scored EvidenceDocument."""
    now = datetime.now(timezone.utc)
    issued = issued_at or now.strftime("%Y-%m-%dT%H:%M:%SZ")
    ttl = DOC_TTL_DAYS.get(doc_type, 365)
    if expires_at:
        expires = expires_at
    else:
        issued_dt = datetime.fromisoformat(issued.replace("Z", "+00:00"))
        expires = (issued_dt + timedelta(days=ttl)).strftime("%Y-%m-%dT%H:%M:%SZ")

    doc_id = f"DOC-{system.id.replace('SYS-', '')}-{doc_type}-{uuid.uuid4().hex[:5].upper()}"
    pages, sha = extract_pages_from_upload(filename, mime_type, content_text, content_base64)
    chunks = chunk_pages_structured(doc_id, doc_type, pages)

    doc = EvidenceDocument(
        id=doc_id,
        system_id=system.id,
        doc_type=doc_type,
        title=title.strip() or filename,
        version=version.strip() or "1.0",
        filename=filename,
        mime_type=mime_type,
        sha256=sha,
        issued_at=issued,
        expires_at=expires,
        parse_status="INDEXED",
        chunks=chunks,
        compartment_tags=list(system.compartment_tags),
        uploaded_by=uploaded_by,
        uploaded_at=now.strftime("%Y-%m-%dT%H:%M:%SZ"),
    )

    gap_score, gap_findings = evaluate_document_gaps(doc, system, controls, responses, alerts)
    doc.gap_score = gap_score
    doc.gap_findings = gap_findings
    return doc
