"""SQLite/PostgreSQL-ready persistence repository with ABAC filtering, SoD, and hash-chained audit ledger."""

from __future__ import annotations

import hashlib
import json
import sqlite3
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

from .config import DB_PATH, DOC_TTL_DAYS
from .models import (
    AssessorReview,
    AuditFinding,
    AuditTrailEntry,
    ControlResponse,
    EvidenceDocument,
    PoamCase,
    Programme,
    RemediationTask,
    StatementOfAssurance,
    SubmissionSnapshot,
    SystemRecord,
    TelemetryAlert,
    UserPersona,
)
from .oscal import sign_canonical_payload
from .scoring import compute_system_metrics, evaluate_control_scope, evaluate_document_freshness
from .seed_data import CONTROLS, SBD_PRINCIPLES, build_seed_dataset, default_tlb_for_branch

GENESIS_HASH = "sha256:" + "0" * 64


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class AegisRepository:
    """Thread-safe SQLite repository preserving full relational & ABAC semantics locally."""

    def __init__(self, db_path: Path = DB_PATH) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._init_schema()
        self._seed_if_empty()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._lock, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS kv_entities (
                    entity_type TEXT NOT NULL,
                    id TEXT NOT NULL,
                    parent_id TEXT,
                    updated_at TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    PRIMARY KEY (entity_type, id)
                );
                CREATE INDEX IF NOT EXISTS idx_kv_type_parent ON kv_entities(entity_type, parent_id);

                CREATE TABLE IF NOT EXISTS audit_trail_ledger (
                    seq_no INTEGER PRIMARY KEY AUTOINCREMENT,
                    id TEXT NOT NULL UNIQUE,
                    timestamp_utc TEXT NOT NULL,
                    actor_id TEXT NOT NULL,
                    actor_name TEXT NOT NULL,
                    actor_role TEXT NOT NULL,
                    system_id TEXT,
                    system_name TEXT,
                    action_type TEXT NOT NULL,
                    rationale TEXT NOT NULL,
                    payload_digest TEXT NOT NULL,
                    prev_hash TEXT NOT NULL,
                    entry_hash TEXT NOT NULL,
                    kms_signature TEXT NOT NULL
                );
                """
            )

    def _put(self, conn: sqlite3.Connection, etype: str, eid: str, payload: dict[str, Any], parent_id: Optional[str] = None) -> None:
        conn.execute(
            """
            INSERT INTO kv_entities (entity_type, id, parent_id, updated_at, payload_json)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(entity_type, id) DO UPDATE SET
                parent_id = excluded.parent_id,
                updated_at = excluded.updated_at,
                payload_json = excluded.payload_json
            """,
            (etype, eid, parent_id, utc_now(), json.dumps(payload)),
        )

    def _seed_if_empty(self) -> None:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT COUNT(*) AS cnt FROM kv_entities WHERE entity_type='system'").fetchone()
            if row and row["cnt"] > 0:
                return
            self._load_seed(conn)

    def reset_seed(self) -> None:
        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM kv_entities")
            conn.execute("DELETE FROM audit_trail_ledger")
            self._load_seed(conn)

    def _load_seed(self, conn: sqlite3.Connection) -> None:
        seed = build_seed_dataset()
        for u in seed["users"]:
            self._put(conn, "user", u.id, u.model_dump())
        for p in seed["programmes"]:
            self._put(conn, "programme", p.id, p.model_dump())
        for s in seed["systems"]:
            self._put(conn, "system", s.id, s.model_dump(), s.programme_id)
        for r in seed["responses"]:
            self._put(conn, "response", f"{r.system_id}::{r.control_id}", r.model_dump(), r.system_id)
        for d in seed["documents"]:
            self._put(conn, "document", d.id, d.model_dump(), d.system_id or d.programme_id)
        for t in seed["telemetry_alerts"]:
            self._put(conn, "telemetry", t.id, t.model_dump(), t.system_id)
        for soa in seed["soas"]:
            self._put(conn, "soa", soa.system_id, soa.model_dump(), soa.system_id)
        for poam in seed["poam_cases"]:
            self._put(conn, "poam", poam.id, poam.model_dump(), poam.system_id)
        for snap in seed["snapshots"]:
            self._put(conn, "snapshot", snap.id, snap.model_dump(), snap.system_id)
        for rev in seed["reviews"]:
            self._put(conn, "review", rev.id, rev.model_dump(), rev.system_id)

        # Seed immutable hash-chained audit ledger entries
        initial_events = [
            ("usr-sro-land", "Brig H. Sterling", "SRO", "SYS-CYBER-01", "CySOC Federated Cross-Domain Guard", "SOA_ISSUED", "Issued 12-month Statement of Assurance following zero-CVE cATO verification."),
            ("usr-jenkins", "Wg Cdr S. Jenkins RAF", "ASSESSOR_1LA", "SYS-AIR-01", "Typhoon Mission Planning OS Node", "REMEDIATION_PACK_DISPATCHED", "Dispatched 1LA Gap & Remediation Pack (v3) to Sqn Ldr Reid covering 3 offline CVEs and missing DPIA/DR."),
            ("usr-brooks", "Maj R. Brooks", "SYSTEM_OWNER", "SYS-LAND-02", "Bowman OS Field Logistics Portal", "SNAPSHOT_SUBMITTED", "Submitted immutable Snapshot v2 for 1LA assurance review prior to SoA expiry."),
            ("usr-jenkins", "Wg Cdr S. Jenkins RAF", "ASSESSOR_1LA", "SYS-LAND-02", "Bowman OS Field Logistics Portal", "AI_PRE_AUDIT_COMPLETED", "Assessor AI Bot completed 3-way triangulation on Snapshot v2; flagged 4 critical/high blindspot findings awaiting 1-click dispatch."),
        ]
        for actor_id, actor_name, actor_role, sid, sname, action, rationale in initial_events:
            self._append_audit_locked(conn, actor_id, actor_name, actor_role, sid, sname, action, rationale, {"seed": True})

    def _append_audit_locked(
        self,
        conn: sqlite3.Connection,
        actor_id: str,
        actor_name: str,
        actor_role: str,
        system_id: Optional[str],
        system_name: Optional[str],
        action_type: str,
        rationale: str,
        payload: dict[str, Any],
    ) -> AuditTrailEntry:
        prev_row = conn.execute(
            "SELECT entry_hash FROM audit_trail_ledger ORDER BY seq_no DESC LIMIT 1"
        ).fetchone()
        prev_hash = prev_row["entry_hash"] if prev_row else GENESIS_HASH
        ts = utc_now()
        entry_id = f"AUD-{uuid.uuid4().hex[:10].upper()}"
        digest, signature = sign_canonical_payload(
            {
                "id": entry_id,
                "ts": ts,
                "actor_id": actor_id,
                "action_type": action_type,
                "system_id": system_id,
                "prev_hash": prev_hash,
                "payload": payload,
            }
        )
        entry_hash = "sha256:" + hashlib.sha256(f"{prev_hash}|{digest}".encode("utf-8")).hexdigest()
        cur = conn.execute(
            """
            INSERT INTO audit_trail_ledger (
                id, timestamp_utc, actor_id, actor_name, actor_role,
                system_id, system_name, action_type, rationale,
                payload_digest, prev_hash, entry_hash, kms_signature
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                entry_id, ts, actor_id, actor_name, actor_role,
                system_id, system_name, action_type, rationale,
                digest, prev_hash, entry_hash, signature,
            ),
        )
        return AuditTrailEntry(
            seq_no=int(cur.lastrowid or 0),
            id=entry_id,
            timestamp_utc=ts,
            actor_id=actor_id,
            actor_name=actor_name,
            actor_role=actor_role,
            system_id=system_id,
            system_name=system_name,
            action_type=action_type,
            rationale=rationale,
            payload_digest=digest,
            prev_hash=prev_hash,
            entry_hash=entry_hash,
            kms_signature=signature,
        )

    def append_audit(
        self,
        actor: UserPersona,
        system_id: Optional[str],
        system_name: Optional[str],
        action_type: str,
        rationale: str,
        payload: dict[str, Any],
    ) -> AuditTrailEntry:
        with self._lock, self._connect() as conn:
            return self._append_audit_locked(
                conn, actor.id, actor.display_name, actor.role, system_id, system_name, action_type, rationale, payload
            )

    # -------------------------------------------------------------------------
    # Queries & ABAC Enforcement
    # -------------------------------------------------------------------------
    def list_users(self) -> list[UserPersona]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='user'").fetchall()
            return [UserPersona(**json.loads(r["payload_json"])) for r in rows]

    def get_user(self, user_id: str) -> UserPersona:
        users = {u.id: u for u in self.list_users()}
        if user_id in users:
            return users[user_id]
        return next(iter(users.values()))

    def list_programmes(self) -> list[Programme]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='programme'").fetchall()
            return [Programme(**json.loads(r["payload_json"])) for r in rows]

    def get_programme(self, prog_id: str) -> Optional[Programme]:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT payload_json FROM kv_entities WHERE entity_type='programme' AND id=?", (prog_id,)
            ).fetchone()
            return Programme(**json.loads(row["payload_json"])) if row else None

    def _hydrate_system(self, raw_json: str) -> SystemRecord:
        obj = json.loads(raw_json)
        if "tlb_code" not in obj or not obj.get("tlb_code"):
            tc, tn = default_tlb_for_branch(obj.get("branch", "CYBER"), bool(obj.get("is_joint", False)))
            obj["tlb_code"] = tc
            obj["tlb_name"] = tn
        return SystemRecord(**obj)

    def list_all_systems(self) -> list[SystemRecord]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='system'").fetchall()
            return [self._hydrate_system(r["payload_json"]) for r in rows]

    def filter_systems_for_persona(self, persona: UserPersona, systems: Optional[list[SystemRecord]] = None) -> list[SystemRecord]:
        """Enforces ABAC compartment + branch + assignment isolation."""
        pool = systems if systems is not None else self.list_all_systems()
        if persona.role in ("ADMIN", "AUDITOR_2LA", "ASSESSOR_1LA"):
            return [
                s for s in pool
                if set(s.compartment_tags).issubset(set(persona.authorised_compartments))
                and s.branch in persona.authorised_branches
            ]
        out: list[SystemRecord] = []
        for s in pool:
            if not set(s.compartment_tags).issubset(set(persona.authorised_compartments)):
                continue
            if persona.role == "SRO" and s.sro_user_id == persona.id:
                out.append(s)
            elif persona.role == "SYSTEM_OWNER" and (
                s.delivery_lead_user_id == persona.id
                or (isinstance(persona.assigned_system_ids, list) and s.id in persona.assigned_system_ids)
            ):
                out.append(s)
            elif persona.role == "SME" and (
                isinstance(persona.assigned_system_ids, list) and s.id in persona.assigned_system_ids
            ):
                out.append(s)
        return out

    def get_system(self, system_id: str) -> Optional[SystemRecord]:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT payload_json FROM kv_entities WHERE entity_type='system' AND id=?", (system_id,)
            ).fetchone()
            return self._hydrate_system(row["payload_json"]) if row else None

    def save_system(self, system: SystemRecord) -> SystemRecord:
        system.updated_at = utc_now()
        with self._lock, self._connect() as conn:
            self._put(conn, "system", system.id, system.model_dump(), system.programme_id)
        return system

    def get_responses_for_system(self, system_id: str) -> dict[str, ControlResponse]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT payload_json FROM kv_entities WHERE entity_type='response' AND parent_id=?",
                (system_id,),
            ).fetchall()
            out: dict[str, ControlResponse] = {}
            for r in rows:
                cr = ControlResponse(**json.loads(r["payload_json"]))
                out[cr.control_id] = cr
            return out

    def get_all_responses_by_system(self) -> dict[str, dict[str, ControlResponse]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='response'").fetchall()
            res: dict[str, dict[str, ControlResponse]] = {}
            for r in rows:
                cr = ControlResponse(**json.loads(r["payload_json"]))
                res.setdefault(cr.system_id, {})[cr.control_id] = cr
            return res

    def save_response(self, resp: ControlResponse) -> ControlResponse:
        resp.updated_at = utc_now()
        with self._lock, self._connect() as conn:
            self._put(conn, "response", f"{resp.system_id}::{resp.control_id}", resp.model_dump(), resp.system_id)
        return resp

    def save_responses_bulk(self, resps: list[ControlResponse]) -> None:
        now_s = utc_now()
        with self._lock, self._connect() as conn:
            for resp in resps:
                resp.updated_at = now_s
                self._put(conn, "response", f"{resp.system_id}::{resp.control_id}", resp.model_dump(), resp.system_id)

    def recompute_scoping_for_system(self, system: SystemRecord) -> list[ControlResponse]:
        prog = self.get_programme(system.programme_id) if system.programme_id else None
        existing = self.get_responses_for_system(system.id)
        updated: list[ControlResponse] = []
        now_s = utc_now()
        for ctrl in CONTROLS:
            scope_state, scope_reason = evaluate_control_scope(ctrl, system.scoping_tags, prog)
            cur = existing.get(ctrl.id)
            if not cur:
                cur = ControlResponse(system_id=system.id, control_id=ctrl.id, updated_at=now_s)
            cur.scope_state = scope_state
            cur.scope_reason = scope_reason
            if scope_state == "INHERITED_VERIFIED" and prog:
                cur.claim_status = "COMPLIANT"
                cur.provenance = "confirmed"
                cur.answer_text = f"Automatically inherited from accredited parent programme {prog.name} ({prog.code})."
                cur.source_note = f"Inherited from {prog.code}"
                cur.assessor_verdict = "APPROVED"
            updated.append(cur)
        self.save_responses_bulk(updated)
        return updated

    def list_documents(self, system_id: Optional[str] = None, include_programme_id: Optional[str] = None) -> list[EvidenceDocument]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='document'").fetchall()
            docs = [EvidenceDocument(**json.loads(r["payload_json"])) for r in rows]
        if system_id:
            docs = [
                d for d in docs
                if d.system_id == system_id or (include_programme_id and d.programme_id == include_programme_id)
            ]
        # Attach live freshness status
        sys_obj = self.get_system(system_id) if system_id else None
        out: list[EvidenceDocument] = []
        for d in docs:
            arch_ts = sys_obj.last_architecture_change_at if (sys_obj and d.system_id == sys_obj.id) else None
            fs, fr, dl = evaluate_document_freshness(d, arch_ts)
            d.freshness_status = fs
            d.freshness_reason = fr
            d.days_until_expiry = dl
            out.append(d)
        return out

    def get_all_documents_by_parent(self) -> dict[str, list[EvidenceDocument]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='document'").fetchall()
            out: dict[str, list[EvidenceDocument]] = {}
            for r in rows:
                d = EvidenceDocument(**json.loads(r["payload_json"]))
                key = d.system_id or d.programme_id or "GLOBAL"
                out.setdefault(key, []).append(d)
            return out

    def save_document(self, doc: EvidenceDocument) -> EvidenceDocument:
        with self._lock, self._connect() as conn:
            self._put(conn, "document", doc.id, doc.model_dump(), doc.system_id or doc.programme_id)
        return doc

    def delete_document(self, doc_id: str) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute("DELETE FROM kv_entities WHERE entity_type='document' AND id=?", (doc_id,))
            return cur.rowcount > 0

    def list_telemetry(self, system_id: Optional[str] = None) -> list[TelemetryAlert]:
        with self._lock, self._connect() as conn:
            if system_id:
                rows = conn.execute(
                    "SELECT payload_json FROM kv_entities WHERE entity_type='telemetry' AND parent_id=?", (system_id,)
                ).fetchall()
            else:
                rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='telemetry'").fetchall()
            return [TelemetryAlert(**json.loads(r["payload_json"])) for r in rows]

    def save_telemetry(self, alert: TelemetryAlert) -> TelemetryAlert:
        with self._lock, self._connect() as conn:
            self._put(conn, "telemetry", alert.id, alert.model_dump(), alert.system_id)
        return alert

    def list_poams(self, system_id: Optional[str] = None) -> list[PoamCase]:
        with self._lock, self._connect() as conn:
            if system_id:
                rows = conn.execute(
                    "SELECT payload_json FROM kv_entities WHERE entity_type='poam' AND parent_id=?", (system_id,)
                ).fetchall()
            else:
                rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='poam'").fetchall()
            return [PoamCase(**json.loads(r["payload_json"])) for r in rows]

    def save_poam(self, poam: PoamCase) -> PoamCase:
        with self._lock, self._connect() as conn:
            self._put(conn, "poam", poam.id, poam.model_dump(), poam.system_id)
        return poam

    def get_soas_by_system(self) -> dict[str, StatementOfAssurance]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='soa'").fetchall()
            return {
                s.system_id: s
                for s in (StatementOfAssurance(**json.loads(r["payload_json"])) for r in rows)
            }

    def save_soa(self, soa: StatementOfAssurance) -> StatementOfAssurance:
        with self._lock, self._connect() as conn:
            self._put(conn, "soa", soa.system_id, soa.model_dump(), soa.system_id)
        return soa

    def list_snapshots(self, system_id: Optional[str] = None) -> list[SubmissionSnapshot]:
        with self._lock, self._connect() as conn:
            if system_id:
                rows = conn.execute(
                    "SELECT payload_json FROM kv_entities WHERE entity_type='snapshot' AND parent_id=?", (system_id,)
                ).fetchall()
            else:
                rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='snapshot'").fetchall()
            snaps = [SubmissionSnapshot(**json.loads(r["payload_json"])) for r in rows]
            snaps.sort(key=lambda s: s.submitted_at, reverse=True)
            return snaps

    def save_snapshot(self, snap: SubmissionSnapshot) -> SubmissionSnapshot:
        with self._lock, self._connect() as conn:
            self._put(conn, "snapshot", snap.id, snap.model_dump(), snap.system_id)
        return snap

    def list_reviews(self, system_id: Optional[str] = None) -> list[AssessorReview]:
        with self._lock, self._connect() as conn:
            if system_id:
                rows = conn.execute(
                    "SELECT payload_json FROM kv_entities WHERE entity_type='review' AND parent_id=?", (system_id,)
                ).fetchall()
            else:
                rows = conn.execute("SELECT payload_json FROM kv_entities WHERE entity_type='review'").fetchall()
            revs = [AssessorReview(**json.loads(r["payload_json"])) for r in rows]
            revs.sort(key=lambda r: r.updated_at, reverse=True)
            return revs

    def get_review(self, review_id: str) -> Optional[AssessorReview]:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT payload_json FROM kv_entities WHERE entity_type='review' AND id=?", (review_id,)
            ).fetchone()
            return AssessorReview(**json.loads(row["payload_json"])) if row else None

    def save_review(self, review: AssessorReview) -> AssessorReview:
        review.updated_at = utc_now()
        with self._lock, self._connect() as conn:
            self._put(conn, "review", review.id, review.model_dump(), review.system_id)
        return review

    def list_dispatched_tasks(self, system_id: Optional[str] = None) -> list[RemediationTask]:
        """Returns remediation tasks from dispatched reviews (materialized into Project Lead workspace)."""
        tasks: list[RemediationTask] = []
        for rev in self.list_reviews(system_id):
            if rev.dispatched_at:
                tasks.extend(rev.tasks)
        return tasks

    def list_all_tasks(self, system_id: Optional[str] = None) -> list[RemediationTask]:
        tasks: list[RemediationTask] = []
        for rev in self.list_reviews(system_id):
            tasks.extend(rev.tasks)
        return tasks

    def list_audit_trail(self, limit: int = 50) -> list[AuditTrailEntry]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM audit_trail_ledger ORDER BY seq_no DESC LIMIT ?", (limit,)
            ).fetchall()
            return [AuditTrailEntry(**dict(r)) for r in rows]

    def verify_audit_chain(self) -> bool:
        """Cryptographically verifies the entire hash-chained audit ledger."""
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT * FROM audit_trail_ledger ORDER BY seq_no ASC").fetchall()
        expected_prev = GENESIS_HASH
        for r in rows:
            if r["prev_hash"] != expected_prev:
                return False
            recomputed = "sha256:" + hashlib.sha256(
                f"{r['prev_hash']}|{r['payload_digest']}".encode("utf-8")
            ).hexdigest()
            if recomputed != r["entry_hash"]:
                return False
            expected_prev = r["entry_hash"]
        return True

    def compute_metrics_for_system(self, system: SystemRecord):
        prog = self.get_programme(system.programme_id) if system.programme_id else None
        resps = self.get_responses_for_system(system.id)
        docs = self.list_documents(system.id, system.programme_id)
        alerts = self.list_telemetry(system.id)
        poams = self.list_poams(system.id)
        tasks = self.list_dispatched_tasks(system.id)
        soa = self.get_soas_by_system().get(system.id)
        return compute_system_metrics(
            system=system,
            controls=CONTROLS,
            responses=resps,
            docs=docs,
            alerts=alerts,
            poams=poams,
            tasks=tasks,
            soa=soa,
            sbd_defs=SBD_PRINCIPLES,
            programme=prog,
        )

    def create_submission_snapshot(self, system: SystemRecord, actor: UserPersona) -> SubmissionSnapshot:
        """Freezes an immutable versioned snapshot of the system's current state."""
        existing = self.list_snapshots(system.id)
        rev_no = (max((s.revision_no for s in existing), default=0)) + 1
        metrics = self.compute_metrics_for_system(system)
        docs = self.list_documents(system.id, system.programme_id)
        alerts = self.list_telemetry(system.id)
        resps = self.get_responses_for_system(system.id)

        payload_to_hash = {
            "system_id": system.id,
            "revision_no": rev_no,
            "profile": system.profile.model_dump(),
            "responses": {k: v.model_dump() for k, v in sorted(resps.items())},
            "docs": [d.sha256 for d in docs],
        }
        snap_hash, _ = sign_canonical_payload(payload_to_hash)
        snap = SubmissionSnapshot(
            id=f"SNAP-{system.id.replace('SYS-', '')}-V{rev_no}-{uuid.uuid4().hex[:4].upper()}",
            system_id=system.id,
            revision_no=rev_no,
            lifecycle_stage="SUBMITTED_SNAPSHOT",
            snapshot_hash=snap_hash,
            self_attested_pct=metrics.self_attested_pct,
            verified_effective_pct=metrics.verified_effective_pct,
            profile_snapshot=system.profile.model_dump(),
            responses_summary={
                "applicable": metrics.applicable_count,
                "inherited": metrics.inherited_verified_count,
                "completed": metrics.completed_count,
                "confirmed": metrics.confirmed_count,
                "auto_drafted": metrics.auto_drafted_count,
                "discrepancies": metrics.unresolved_discrepancies,
            },
            document_manifest=[
                {
                    "id": d.id,
                    "doc_type": d.doc_type,
                    "title": d.title,
                    "version": d.version,
                    "sha256": d.sha256,
                    "freshness_status": d.freshness_status,
                    "gap_score": d.gap_score,
                }
                for d in docs
            ],
            telemetry_snapshot=[a.model_dump() for a in alerts],
            submitted_by=actor.display_name,
            submitted_at=utc_now(),
        )
        self.save_snapshot(snap)
        system.lifecycle_stage = "ASSESSOR_REVIEW"
        self.save_system(system)
        self.append_audit(
            actor=actor,
            system_id=system.id,
            system_name=system.name,
            action_type="SNAPSHOT_SUBMITTED",
            rationale=f"Froze immutable Submission Snapshot v{rev_no} ({snap_hash[:22]}...) for 1LA/2LA assurance review.",
            payload={"snapshot_id": snap.id, "revision_no": rev_no},
        )
        return snap


repo = AegisRepository()
