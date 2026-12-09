import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Cpu,
  FileCode2,
  FileText,
  FileUp,
  Layers,
  Lock,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { BRANCH_CONFIGS, PROFILE_SECTIONS } from '../domain/branches';
import { api } from '../services/api';
import type {
  AssuranceDomainDef,
  ClaimStatus,
  DeliveryChatResponse,
  DocType,
  SystemDetailPayload,
  SystemWithMetrics,
  UserPersona,
} from '../types/aegis';
import { BranchInsignia } from './BranchInsignia';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
  meta?: DeliveryChatResponse;
}

interface FacilitatorWorkspaceProps {
  detail: SystemDetailPayload;
  allSystems: SystemWithMetrics[];
  domains: AssuranceDomainDef[];
  users: UserPersona[];
  activePersona: UserPersona;
  initialSubTab?: 'profile' | 'controls' | 'documents' | 'remediation';
  initialDomainId?: string | null;
  onSelectSystem: (systemId: string) => void;
  onOpenTriage: () => void;
  onOpenOscal: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
}

const DOC_TYPES: DocType[] = ['HLD', 'LLD', 'ITHC', 'DPIA', 'SBOM', 'DR_PLAN', 'SAFETY_CASE', 'RBC'];

export function FacilitatorWorkspace({
  detail,
  allSystems,
  domains,
  users,
  activePersona,
  initialSubTab = 'documents',
  initialDomainId = null,
  onSelectSystem,
  onOpenTriage,
  onOpenOscal,
  onRefresh,
  onNotify,
}: FacilitatorWorkspaceProps) {
  const [subTab, setSubTab] = useState<'profile' | 'controls' | 'documents' | 'remediation'>(initialSubTab);
  const [selectedDomain, setSelectedDomain] = useState<string>(initialDomainId ?? 'ALL');
  const [ctrlFilter, setCtrlFilter] = useState<'ALL' | 'INCOMPLETE' | 'FLAGGED' | 'DELEGATED' | 'INHERITED' | 'AUTO_NA'>('ALL');
  const [ctrlSearch, setCtrlSearch] = useState('');
  const [expandedCtrls, setExpandedCtrls] = useState<Record<string, boolean>>({});
  const [submittingSnap, setSubmittingSnap] = useState(false);

  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: `Connected to **${detail.system.name}** (${detail.system.code}). Paste rough engineering notes, ask how to satisfy a JSP 440 / JSP 604 control, or select **Run pre-check** to pinpoint document shortfalls and telemetry contradictions before submitting to your Assessor.`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);

  const [showUpload, setShowUpload] = useState(false);
  const [docType, setDocType] = useState<DocType>('HLD');
  const [docTitle, setDocTitle] = useState('');
  const [docVersion, setDocVersion] = useState('2.0');
  const [docFilename, setDocFilename] = useState('system-hld-v2.md');
  const [docText, setDocText] = useState('');
  const [docBase64, setDocBase64] = useState<string | undefined>(undefined);
  const [docMime, setDocMime] = useState('text/markdown');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const isReadOnly = ['ASSESSOR_1LA', 'AUDITOR_2LA', 'SRO'].includes(activePersona.role);
  const branchCfg = BRANCH_CONFIGS[detail.system.branch];

  const activeAlertsByCtrl = useMemo(() => {
    const map = new Map<string, (typeof detail.telemetry_alerts)[0]>();
    for (const a of detail.telemetry_alerts) {
      if (a.status !== 'RESOLVED') map.set(a.control_id, a);
    }
    return map;
  }, [detail.telemetry_alerts]);

  const filteredControls = useMemo(() => {
    const q = ctrlSearch.trim().toLowerCase();
    return detail.controls.filter((c) => {
      if (selectedDomain !== 'ALL' && c.domain_id !== selectedDomain) return false;
      const resp = detail.responses[c.id];
      const alert = activeAlertsByCtrl.get(c.id);
      if (ctrlFilter === 'AUTO_NA') return resp?.scope_state === 'AUTO_NOT_APPLICABLE';
      if (ctrlFilter === 'INHERITED') return resp?.scope_state === 'INHERITED_VERIFIED' || resp?.scope_state === 'INHERITED_STALE';
      if (ctrlFilter === 'DELEGATED') return Boolean(resp?.delegated_to_user_id);
      if (ctrlFilter === 'FLAGGED') return Boolean(alert || resp?.assessor_verdict === 'DISCREPANCY_FLAGGED');
      if (ctrlFilter === 'INCOMPLETE') {
        return resp?.scope_state === 'APPLICABLE' && (resp.claim_status === 'UNANSWERED' || resp.claim_status === 'NON_COMPLIANT' || resp.provenance === 'auto-drafted');
      }
      if (q) {
        return (
          c.id.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.reference.toLowerCase().includes(q) ||
          c.prompt.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [detail.controls, detail.responses, selectedDomain, ctrlFilter, ctrlSearch, activeAlertsByCtrl]);

  const sendCopilot = async (text: string, mode: 'chat' | 'precheck' | 'draft-section' = 'chat', targetDocType?: string) => {
    const clean = text.trim();
    if (!clean || chatBusy) return;
    setChatInput('');
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setChatBusy(true);
    try {
      const res = await api.deliveryChat({
        system_id: detail.system.id,
        message: clean,
        mode,
        target_doc_type: targetDocType,
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.assistant_message, meta: res }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `**Guardrail Notice:** ${(err as Error).message}` }]);
    } finally {
      setChatBusy(false);
    }
  };

  const handleApplyPatches = async (meta: DeliveryChatResponse) => {
    try {
      if (meta.profile_patches.length > 0) {
        await api.patchProfile(detail.system.id, meta.profile_patches);
      }
      for (const cp of meta.control_patches) {
        await api.patchControl(detail.system.id, cp.control_id, {
          claim_status: cp.claim_status,
          answer_text: cp.answer_text,
          provenance: 'auto-drafted',
          source_note: cp.source_note,
        });
      }
      await onRefresh();
      onNotify('Applied AI auto-drafted patches (review and confirm before submission).');
    } catch (err) {
      onNotify((err as Error).message, 'err');
    }
  };

  const handleConfirmAll = async () => {
    try {
      const res = await api.confirmAllDrafted(detail.system.id);
      await onRefresh();
      onNotify(`Confirmed ${res.confirmed_fields} profile field(s) and ${res.confirmed_controls} control answer(s).`);
    } catch (err) {
      onNotify((err as Error).message, 'err');
    }
  };

  const handleControlSave = async (
    controlId: string,
    body: { claim_status?: ClaimStatus; answer_text?: string; local_working_note?: string; provenance?: string }
  ) => {
    try {
      await api.patchControl(detail.system.id, controlId, body);
      await onRefresh();
      onNotify(`Saved ${controlId} (provenance confirmed).`);
    } catch (err) {
      onNotify((err as Error).message, 'err');
    }
  };

  const handleDelegate = async (controlId: string, userId: string) => {
    try {
      await api.delegateControl(detail.system.id, controlId, {
        delegated_to_user_id: userId || null,
        delegation_note: userId ? 'Delegated from Facilitator Workspace for SME evidence verification.' : '',
      });
      await onRefresh();
      onNotify(userId ? `Delegated ${controlId} to SME.` : `Cleared delegation on ${controlId}.`);
    } catch (err) {
      onNotify((err as Error).message, 'err');
    }
  };

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    setDocFilename(file.name);
    setDocMime(file.type || 'application/octet-stream');
    if (!docTitle) setDocTitle(file.name.replace(/\.[^.]+$/, ''));
    const reader = new FileReader();
    if (file.name.toLowerCase().endsWith('.pdf')) {
      reader.onload = () => {
        setDocBase64(String(reader.result || ''));
        setDocText('');
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        setDocText(String(reader.result || ''));
        setDocBase64(undefined);
      };
      reader.readAsText(file);
    }
  };

  const handleUploadDoc = async () => {
    if (!docTitle.trim()) return;
    setUploadingDoc(true);
    try {
      await api.uploadDocument(detail.system.id, {
        doc_type: docType,
        title: docTitle.trim(),
        version: docVersion.trim() || '1.0',
        filename: docFilename.trim() || `${docType.toLowerCase()}.md`,
        mime_type: docMime,
        content_text: docBase64 ? undefined : docText,
        content_base64: docBase64,
      });
      setShowUpload(false);
      setDocTitle('');
      setDocText('');
      setDocBase64(undefined);
      await onRefresh();
      onNotify('Document indexed, freshness evaluated, and clause gap score computed.');
    } catch (err) {
      onNotify((err as Error).message, 'err');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSubmitSnapshot = async () => {
    setSubmittingSnap(true);
    try {
      await api.submitSnapshot(detail.system.id);
      await onRefresh();
      onNotify('Froze immutable Submission Snapshot and triggered Assessor AI pre-audit.');
    } catch (err) {
      onNotify((err as Error).message, 'err');
    } finally {
      setSubmittingSnap(false);
    }
  };

  const plTasks = detail.remediation_tasks.filter((t) => t.party === 'PROJECT_LEAD');
  const openPlTasks = plTasks.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS');

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-5 space-y-4 lg:h-[calc(100dvh-146px)] flex flex-col">
      {/* Contextual Top Toolbar */}
      <div className="bg-[#f3f2f1] border border-[#b1b4b6] border-l-4 border-l-[#1d70b8] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 bg-white border border-[#b1b4b6] flex items-center justify-center shrink-0 ${branchCfg.accentText}`}>
            <BranchInsignia branch={detail.system.branch} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Switch system in workspace"
                value={detail.system.id}
                onChange={(e) => onSelectSystem(e.target.value)}
                className="font-bold text-base bg-white border-2 border-[#0b0c0c] px-2 py-0.5 text-[#0b0c0c] cursor-pointer max-w-[300px] truncate"
              >
                {allSystems.map((s) => (
                  <option key={s.system.id} value={s.system.id}>
                    {s.system.name} ({s.system.code})
                  </option>
                ))}
              </select>
              {detail.system.is_joint && <span className="govuk-tag govuk-tag--blue">Joint</span>}
              {detail.metrics.is_blindspot && <span className="govuk-tag govuk-tag--red">Blindspot</span>}
            </div>
            <div className="font-mono text-[11px] text-[#505a5f] flex flex-wrap items-center gap-2 mt-1">
              <span>{branchCfg.authority}</span>
              <span>·</span>
              <span className="text-[#0b0c0c] font-semibold">
                Claimed {detail.metrics.self_attested_pct}% / Verified {detail.metrics.verified_effective_pct}%
              </span>
              {detail.programme && (
                <span className="text-[#00703c] font-semibold">
                  · Inherits {detail.metrics.inherited_verified_count} ctrls from {detail.programme.code}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isReadOnly && (
            <span className="govuk-tag govuk-tag--yellow inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> Read-only ({activePersona.role} SoD)
            </span>
          )}
          <button
            type="button"
            disabled={isReadOnly}
            onClick={onOpenTriage}
            className="govuk-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-40"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Smart triage ({detail.system.scoping_tags.length})
          </button>
          <button
            type="button"
            onClick={onOpenOscal}
            className="govuk-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            OSCAL 1.1.2
          </button>
          <button
            type="button"
            disabled={isReadOnly || submittingSnap}
            onClick={handleSubmitSnapshot}
            className="govuk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs disabled:opacity-40"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {submittingSnap
              ? 'Freezing and pre-auditing...'
              : `Submit snapshot v${(detail.snapshots[0]?.revision_no ?? 0) + 1}`}
          </button>
        </div>
      </div>

      {/* 12-Col Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0">
        {/* LEFT 5 COLS: Agent 1 Delivery Team Co-Pilot */}
        <section className="lg:col-span-5 bg-white border border-[#b1b4b6] flex flex-col overflow-hidden min-h-[460px] lg:min-h-0">
          <div className="px-4 py-3 border-b-2 border-[#0b0c0c] flex items-center justify-between gap-2 bg-[#f3f2f1]">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase text-[#00703c] flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5" /> AGENT 1 · DELIVERY CO-PILOT (GOOGLE ADK)
              </div>
              <div className="text-sm font-bold text-[#0b0c0c]">
                Question assistant &amp; document gap pre-check
              </div>
            </div>
            <button
              type="button"
              disabled={chatBusy}
              onClick={() => sendCopilot('Run a full pre-submission gap check on my answers and documents.', 'precheck')}
              className="govuk-btn-blue px-3 py-1.5 text-xs shrink-0 disabled:opacity-40"
            >
              Run pre-check
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-3.5 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-8 bg-[#1d70b8] text-white border border-[#003078]'
                    : 'mr-2 bg-[#f3f2f1] border-l-4 border-[#00703c] text-[#0b0c0c]'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.text}</div>
                {m.meta && (
                  <div className="mt-2.5 pt-2 border-t border-[#b1b4b6] space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="govuk-tag govuk-tag--green inline-flex items-center gap-1">
                        <Cpu className="w-3 h-3" /> {m.meta.engine}
                      </span>
                      <span className="govuk-tag govuk-tag--blue">{m.meta.grounding_state}</span>
                    </div>
                    {m.meta.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {m.meta.citations.map((c) => (
                          <span key={c} className="govuk-tag govuk-tag--grey">{c}</span>
                        ))}
                      </div>
                    )}
                    {(m.meta.profile_patches.length > 0 || m.meta.control_patches.length > 0) && !isReadOnly && (
                      <button
                        type="button"
                        onClick={() => handleApplyPatches(m.meta!)}
                        className="govuk-btn-primary w-full py-1.5 text-xs"
                      >
                        Apply {m.meta.profile_patches.length + m.meta.control_patches.length} auto-draft patch(es)
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {chatBusy && (
              <div className="govuk-inset govuk-inset--blue text-xs font-mono text-[#144e81] flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                Checking policy corpus, evidence chunks and CySOC telemetry...
              </div>
            )}
          </div>

          <div className="px-3 py-2 border-t border-[#b1b4b6] flex gap-1.5 overflow-x-auto bg-[#f3f2f1]">
            {[
              'Where do my uploaded documents fall short?',
              'How do I resolve Q3.4 PKI MFA contradiction?',
              'Which controls are inherited from our Programme?',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={chatBusy}
                onClick={() => sendCopilot(chip)}
                className="shrink-0 text-xs px-2.5 py-1 border border-[#0b0c0c] bg-white text-[#1d70b8] font-medium hover:bg-[#ffdd00] hover:text-[#0b0c0c]"
              >
                {chip}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCopilot(chatInput);
            }}
            className="p-3 border-t border-[#b1b4b6] flex gap-2 bg-[#f3f2f1]"
          >
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Paste notes or ask Co-Pilot to help with controls or docs..."
              className="govuk-input flex-1 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={chatBusy || !chatInput.trim()}
              className="govuk-btn-primary px-3.5 py-2 text-xs disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </section>

        {/* RIGHT 7 COLS: 7-Principle SbD Strip + 4 Segmented GOV.UK Tabs */}
        <section className="lg:col-span-7 flex flex-col gap-3 min-h-0">
          <div className="grid grid-cols-7 gap-1.5 shrink-0">
            {detail.metrics.sbd_principles.map((p) => {
              const cls =
                p.rag === 'GREEN'
                  ? 'border-[#00703c] bg-[#cce2d8] text-[#005a30]'
                  : p.rag === 'AMBER'
                    ? 'border-[#f47738] bg-[#fff7bf] text-[#594d00]'
                    : 'border-[#d4351c] bg-[#f6d7d2] text-[#942514]';
              return (
                <div
                  key={p.id}
                  title={`${p.code}: ${p.title} (${p.controls_verified}/${p.controls_applicable} verified)`}
                  className={`p-2 border-t-4 border text-center font-mono ${cls}`}
                >
                  <div className="text-[10px] font-bold">{p.code}</div>
                  <div className="text-base font-extrabold tabular-nums mt-0.5">{p.maturity}</div>
                  <div className="text-[9px] font-bold uppercase truncate">
                    {p.discrepancy_count > 0 ? `${p.discrepancy_count} Flag` : p.rag}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-[#b1b4b6] flex-1 flex flex-col overflow-hidden min-h-0">
            <div className="px-4 pt-2 border-b border-[#b1b4b6] bg-[#f3f2f1] flex items-center gap-5 overflow-x-auto shrink-0">
              {[
                { id: 'documents', label: `Evidence & doc gaps (${detail.documents.length})`, badge: detail.metrics.stale_docs_count + detail.metrics.missing_doc_types.length },
                { id: 'controls', label: `Scoped controls (${detail.metrics.applicable_count}/108)`, badge: detail.metrics.unresolved_discrepancies },
                { id: 'remediation', label: `Remediation inbox (${openPlTasks.length})`, badge: openPlTasks.length },
                { id: 'profile', label: 'Capability profile (12)', badge: detail.metrics.auto_drafted_count },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id as typeof subTab)}
                  className={`pb-2.5 pt-1 text-xs whitespace-nowrap border-b-4 transition-colors flex items-center gap-1.5 ${
                    subTab === t.id
                      ? 'border-[#1d70b8] font-bold text-[#0b0c0c]'
                      : 'border-transparent font-medium text-[#1d70b8] hover:text-[#003078]'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.badge > 0 && <span className="govuk-tag govuk-tag--red tabular-nums">{t.badge}</span>}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* TAB: EVIDENCE DOCUMENTS & AI GAP CHECKER */}
              {subTab === 'documents' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#0b0c0c]">
                        Submitted Evidence Vault and AI gap/freshness evaluator
                      </div>
                      <div className="text-xs text-[#505a5f]">
                        Upload HLD, ITHC, DPIA, DR Plan, or CycloneDX SBOMs to inspect clause shortfalls and staleness before submission.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => setShowUpload((v) => !v)}
                      className="govuk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs disabled:opacity-40"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      {showUpload ? 'Close uploader' : 'Upload or paste evidence'}
                    </button>
                  </div>

                  {detail.metrics.missing_doc_types.length > 0 && (
                    <div className="govuk-inset govuk-inset--yellow text-xs text-[#0b0c0c] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#f47738] shrink-0" />
                        <span>
                          <strong>Missing baseline artefacts:</strong>{' '}
                          <span className="font-mono font-bold">{detail.metrics.missing_doc_types.join(', ')}</span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const dt = detail.metrics.missing_doc_types[0];
                          sendCopilot(`Draft the core sections we need for our missing ${dt} artefact.`, 'draft-section', dt);
                        }}
                        className="govuk-btn-secondary px-2.5 py-1 text-xs"
                      >
                        Draft {detail.metrics.missing_doc_types[0]} in Co-Pilot
                      </button>
                    </div>
                  )}

                  {showUpload && (
                    <div className="p-4 bg-[#f3f2f1] border-2 border-[#0b0c0c] space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#0b0c0c] mb-1">Document type</label>
                          <select
                            value={docType}
                            onChange={(e) => setDocType(e.target.value as DocType)}
                            className="govuk-input w-full px-2.5 py-1.5 text-xs"
                          >
                            {DOC_TYPES.map((dt) => (
                              <option key={dt} value={dt}>{dt}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#0b0c0c] mb-1">Title</label>
                          <input
                            value={docTitle}
                            onChange={(e) => setDocTitle(e.target.value)}
                            placeholder="e.g., Bowman OS HLD v2.0"
                            className="govuk-input w-full px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#0b0c0c] mb-1">Version</label>
                          <input
                            value={docVersion}
                            onChange={(e) => setDocVersion(e.target.value)}
                            className="govuk-input w-full px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#0b0c0c] mb-1">
                          Upload file (PDF, Markdown, CycloneDX JSON) or paste text below
                        </label>
                        <input
                          type="file"
                          accept=".pdf,.md,.txt,.json"
                          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                          className="text-xs text-[#0b0c0c]"
                        />
                      </div>
                      <textarea
                        rows={4}
                        value={docText}
                        onChange={(e) => setDocText(e.target.value)}
                        placeholder="Paste document sections here to run immediate clause-level gap & contradiction analysis..."
                        className="govuk-input w-full px-3 py-2 text-xs font-mono"
                      />
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setShowUpload(false)} className="govuk-btn-secondary px-3 py-1.5 text-xs">
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={uploadingDoc || !docTitle.trim()}
                          onClick={handleUploadDoc}
                          className="govuk-btn-primary px-4 py-1.5 text-xs disabled:opacity-40"
                        >
                          {uploadingDoc ? 'Parsing and scoring...' : 'Ingest and run gap analysis'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    {detail.documents.map((doc) => {
                      const freshTag =
                        doc.freshness_status === 'CURRENT'
                          ? 'govuk-tag--green'
                          : doc.freshness_status === 'EXPIRING_SOON'
                            ? 'govuk-tag--yellow'
                            : doc.freshness_status === 'ARCH_DRIFT_STALE'
                              ? 'govuk-tag--purple'
                              : 'govuk-tag--red';
                      return (
                        <div key={doc.id} className="p-4 border border-[#b1b4b6] bg-white space-y-2.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              <FileText className="w-4 h-4 text-[#1d70b8] mt-0.5 shrink-0" />
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="govuk-tag govuk-tag--grey">{doc.doc_type}</span>
                                  <span className="text-sm font-bold text-[#0b0c0c]">{doc.title}</span>
                                  <span className="font-mono text-xs text-[#505a5f]">v{doc.version}</span>
                                  {doc.programme_id && <span className="govuk-tag govuk-tag--blue">Inherited</span>}
                                </div>
                                <div className="font-mono text-[11px] text-[#505a5f] mt-0.5">
                                  {doc.filename} · {doc.freshness_reason}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className={`govuk-tag ${freshTag}`}>{doc.freshness_status}</span>
                              <span className="govuk-tag govuk-tag--grey tabular-nums">Score {doc.gap_score}%</span>
                              {!isReadOnly && doc.system_id && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.deleteDocument(detail.system.id, doc.id);
                                    await onRefresh();
                                  }}
                                  className="p-1 text-[#505a5f] hover:text-[#d4351c]"
                                  title="Delete document"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {doc.gap_findings.length > 0 ? (
                            <div className="space-y-2 pl-6">
                              {doc.gap_findings.map((gf, i) => (
                                <div
                                  key={i}
                                  className={`govuk-inset text-xs ${
                                    gf.status === 'CONTRADICTORY' ? 'govuk-inset--red' : 'govuk-inset--yellow'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[11px] font-bold text-[#0b0c0c]">
                                    <span>
                                      [{gf.status} · {gf.severity}] {gf.control_id} · {gf.policy_reference}
                                    </span>
                                    {gf.cited_page && (
                                      <span className="text-[#505a5f]">
                                        p.{gf.cited_page} {gf.cited_section ? `· ${gf.cited_section}` : ''}
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-1 text-[#0b0c0c]">{gf.summary}</div>
                                  <div className="text-xs text-[#505a5f] mt-1">
                                    <strong className="text-[#0b0c0c]">Recommended fix:</strong> {gf.recommendation}
                                  </div>
                                </div>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  sendCopilot(
                                    `Draft an updated addendum for ${doc.title} (${doc.doc_type}) resolving its ${doc.gap_findings.length} flagged clause gap(s).`,
                                    'draft-section',
                                    doc.doc_type
                                  )
                                }
                                className="text-xs font-bold text-[#1d70b8] underline hover:text-[#003078] inline-flex items-center gap-1"
                              >
                                <Sparkles className="w-3.5 h-3.5" /> Draft missing section in Delivery Co-Pilot
                              </button>
                            </div>
                          ) : (
                            <div className="pl-6 text-xs text-[#005a30] font-medium flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-[#00703c]" />
                              All mapped policy clauses satisfied with verifiable citations.
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB: SCOPED 108 CONTROLS */}
              {subTab === 'controls' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedDomain}
                      onChange={(e) => setSelectedDomain(e.target.value)}
                      className="govuk-input text-xs px-2.5 py-1.5"
                    >
                      <option value="ALL">All 10 Assurance Domains (108)</option>
                      {domains.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} — {d.name} ({d.control_count})
                        </option>
                      ))}
                    </select>
                    <input
                      value={ctrlSearch}
                      onChange={(e) => setCtrlSearch(e.target.value)}
                      placeholder="Filter Q-ID, title, or JSP ref..."
                      className="govuk-input flex-1 min-w-[160px] text-xs px-2.5 py-1.5"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['ALL', 'All'],
                        ['FLAGGED', 'Discrepancies'],
                        ['INCOMPLETE', 'Needs attention'],
                        ['DELEGATED', 'SME delegated'],
                        ['INHERITED', `Inherited (${detail.metrics.inherited_verified_count})`],
                        ['AUTO_NA', `Auto-N/A (${detail.metrics.auto_na_count})`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCtrlFilter(id)}
                        className={`px-2.5 py-1 text-xs font-mono border ${
                          ctrlFilter === id
                            ? 'bg-[#0b0c0c] text-white border-[#0b0c0c] font-bold'
                            : 'bg-[#f3f2f1] text-[#0b0c0c] border-[#b1b4b6] hover:bg-[#dbdad9]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2">
                    {filteredControls.slice(0, 45).map((ctrl) => {
                      const resp = detail.responses[ctrl.id];
                      const alert = activeAlertsByCtrl.get(ctrl.id);
                      const isFlagged = Boolean(alert || resp?.assessor_verdict === 'DISCREPANCY_FLAGGED');
                      const defaultOpen = isFlagged || resp?.claim_status === 'NON_COMPLIANT' || resp?.provenance === 'auto-drafted';
                      const isOpen = expandedCtrls[ctrl.id] ?? defaultOpen;
                      const delegatedUser = users.find((u) => u.id === resp?.delegated_to_user_id);

                      return (
                        <div
                          key={ctrl.id}
                          className={`border ${
                            isFlagged
                              ? 'border-[#d4351c] bg-[#fdf4f3]'
                              : resp?.scope_state === 'INHERITED_VERIFIED'
                                ? 'border-[#00703c] bg-[#f0f8f4]'
                                : 'border-[#b1b4b6] bg-white'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedCtrls((prev) => ({ ...prev, [ctrl.id]: !isOpen }))}
                            className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isOpen ? <ChevronDown className="w-4 h-4 shrink-0 text-[#0b0c0c]" /> : <ChevronRight className="w-4 h-4 shrink-0 text-[#0b0c0c]" />}
                              <span className="font-mono text-xs font-bold text-[#1d70b8]">{ctrl.id}</span>
                              <span className="text-xs font-bold text-[#0b0c0c] truncate">{ctrl.title}</span>
                              <span className="hidden sm:inline font-mono text-[10px] text-[#505a5f]">{ctrl.reference}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {delegatedUser && (
                                <span className="govuk-tag govuk-tag--blue">
                                  SME: {delegatedUser.display_name.split(' ')[1] || delegatedUser.display_name}
                                </span>
                              )}
                              {resp?.provenance === 'auto-drafted' && (
                                <span className="govuk-tag govuk-tag--yellow">Auto-drafted</span>
                              )}
                              {alert && (
                                <span className={`govuk-tag ${alert.status === 'WAIVED_BY_RBC' ? 'govuk-tag--yellow' : 'govuk-tag--red'}`}>
                                  {alert.status === 'WAIVED_BY_RBC' ? 'Waived RBC' : 'CySOC flag'}
                                </span>
                              )}
                              <span className="govuk-tag govuk-tag--grey">
                                {resp?.scope_state === 'AUTO_NOT_APPLICABLE'
                                  ? 'AUTO-N/A'
                                  : resp?.scope_state === 'INHERITED_VERIFIED'
                                    ? 'INHERITED'
                                    : resp?.claim_status ?? 'UNANSWERED'}
                              </span>
                            </div>
                          </button>

                          {isOpen && resp && (
                            <div className="px-4 pb-3.5 pt-2 border-t border-[#b1b4b6] bg-white space-y-2.5 text-xs">
                              {alert && (
                                <div className="govuk-inset govuk-inset--red flex items-start gap-2">
                                  <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-[#d4351c]" />
                                  <div>
                                    <div className="font-bold text-[#0b0c0c]">{alert.finding_title} ({alert.source})</div>
                                    <div className="font-mono text-[11px] text-[#505a5f] mt-0.5">
                                      Observed: {alert.observed_value} · Expected: {alert.expected_value} · Status: {alert.status}
                                    </div>
                                  </div>
                                </div>
                              )}
                              <p className="text-[#0b0c0c] font-medium">{ctrl.prompt}</p>
                              <p className="text-xs text-[#505a5f]">Guidance: {ctrl.guidance}</p>

                              {resp.scope_state === 'AUTO_NOT_APPLICABLE' ? (
                                <div className="p-2.5 bg-[#f3f2f1] font-mono text-[11px] text-[#505a5f] flex items-center justify-between">
                                  <span>{resp.scope_reason}</span>
                                  <button type="button" onClick={onOpenTriage} className="text-[#1d70b8] font-bold underline">
                                    Adjust triage
                                  </button>
                                </div>
                              ) : resp.scope_state === 'INHERITED_VERIFIED' ? (
                                <div className="govuk-inset govuk-inset--green text-[#005a30] text-xs flex items-center gap-2">
                                  <Layers className="w-4 h-4 shrink-0" />
                                  {resp.scope_reason} — no manual response required.
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap gap-1">
                                      {(['COMPLIANT', 'PARTIAL', 'NON_COMPLIANT', 'UNANSWERED'] as ClaimStatus[]).map((st) => (
                                        <button
                                          key={st}
                                          type="button"
                                          disabled={isReadOnly}
                                          onClick={() => handleControlSave(ctrl.id, { claim_status: st, provenance: 'confirmed' })}
                                          className={`px-2.5 py-1 text-[10px] font-mono border disabled:opacity-40 ${
                                            resp.claim_status === st
                                              ? 'bg-[#0b0c0c] text-white border-[#0b0c0c] font-bold'
                                              : 'bg-[#f3f2f1] text-[#0b0c0c] border-[#b1b4b6]'
                                          }`}
                                        >
                                          {st}
                                        </button>
                                      ))}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <UserPlus className="w-3.5 h-3.5 text-[#1d70b8]" />
                                      <select
                                        disabled={isReadOnly}
                                        value={resp.delegated_to_user_id ?? ''}
                                        onChange={(e) => handleDelegate(ctrl.id, e.target.value)}
                                        className="govuk-input px-2 py-1 text-[11px]"
                                      >
                                        <option value="">Delegate to SME...</option>
                                        {users.map((u) => (
                                          <option key={u.id} value={u.id}>
                                            {u.display_name} ({u.role})
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>

                                  <textarea
                                    rows={2}
                                    disabled={isReadOnly}
                                    defaultValue={resp.answer_text}
                                    onBlur={(e) => {
                                      if (e.target.value !== resp.answer_text) {
                                        handleControlSave(ctrl.id, { answer_text: e.target.value, provenance: 'confirmed' });
                                      }
                                    }}
                                    placeholder="Evidence statement and justification (auto-confirms on blur)..."
                                    className="govuk-input w-full px-2.5 py-1.5 text-xs"
                                  />
                                  <input
                                    disabled={isReadOnly}
                                    defaultValue={resp.local_working_note}
                                    onBlur={(e) => {
                                      if (e.target.value !== resp.local_working_note) {
                                        handleControlSave(ctrl.id, { local_working_note: e.target.value });
                                      }
                                    }}
                                    placeholder="1LA Local Working Note (OFFICIAL DB only — automatically stripped by OSCAL 1.1.2 export)..."
                                    className="w-full border border-dashed border-[#505a5f] bg-[#f3f2f1] px-2.5 py-1 text-[11px] font-mono text-[#505a5f]"
                                  />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB: ASSESSOR REMEDIATION INBOX */}
              {subTab === 'remediation' && (
                <div className="space-y-3">
                  <div>
                    <div className="text-sm font-bold text-[#0b0c0c]">
                      Assessor-dispatched remediation actions ({plTasks.length})
                    </div>
                    <div className="text-xs text-[#505a5f]">
                      Action items pushed directly here via 1LA/2LA 1-Click Dispatch. Address each task and submit a new immutable Snapshot to close the loop.
                    </div>
                  </div>
                  {plTasks.length === 0 ? (
                    <div className="p-6 border border-[#b1b4b6] bg-[#f3f2f1] text-center text-xs text-[#505a5f]">
                      <ClipboardCheck className="w-6 h-6 mx-auto mb-2 text-[#00703c]" />
                      No dispatched Assessor remediation tasks open for {detail.system.name}.
                    </div>
                  ) : (
                    plTasks.map((t) => (
                      <div
                        key={t.id}
                        className="p-4 border border-[#b1b4b6] border-l-4 border-l-[#d4351c] bg-white flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="space-y-1 max-w-xl">
                          <div className="flex items-center gap-2">
                            <span className={`govuk-tag ${t.priority === 'IMMEDIATE' ? 'govuk-tag--red' : 'govuk-tag--yellow'}`}>
                              {t.priority}
                            </span>
                            {t.control_id && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedDomain('ALL');
                                  setCtrlSearch(t.control_id!);
                                  setSubTab('controls');
                                }}
                                className="text-xs font-bold text-[#1d70b8] underline"
                              >
                                Jump to {t.control_id}
                              </button>
                            )}
                            <span className="font-mono text-[11px] text-[#505a5f]">Due {t.due_at?.slice(0, 10) ?? 'TBD'}</span>
                          </div>
                          <div className="text-sm font-bold text-[#0b0c0c]">{t.title}</div>
                          <div className="text-xs text-[#505a5f]">{t.action_detail}</div>
                        </div>
                        <select
                          disabled={isReadOnly}
                          value={t.status}
                          onChange={async (e) => {
                            await api.updateTaskStatus(t.id, e.target.value);
                            await onRefresh();
                            onNotify(`Task ${t.id} marked ${e.target.value}.`);
                          }}
                          className="govuk-input px-2.5 py-1.5 text-xs font-mono"
                        >
                          <option value="OPEN">OPEN</option>
                          <option value="IN_PROGRESS">IN_PROGRESS</option>
                          <option value="ADDRESSED">ADDRESSED</option>
                        </select>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB: CAPABILITY PROFILE */}
              {subTab === 'profile' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-[#505a5f]">
                      Human-confirmed fields are protected from silent AI overwrites (<code className="font-mono">409 Provenance Guard</code>).
                    </div>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={handleConfirmAll}
                        className="govuk-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                      >
                        <Check className="w-3.5 h-3.5" /> Confirm all drafted
                      </button>
                    )}
                  </div>
                  {PROFILE_SECTIONS.map((sec) => (
                    <div key={sec.title} className="space-y-2.5">
                      <div className="text-sm font-bold text-[#0b0c0c] border-b-2 border-[#0b0c0c] pb-1">
                        {sec.title}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {sec.fields.map((f) => {
                          const pf = detail.system.profile[f.key] ?? { value: '', provenance: 'empty', updated_at: '', source_note: '' };
                          const pTag =
                            pf.provenance === 'confirmed'
                              ? 'govuk-tag--green'
                              : pf.provenance === 'auto-drafted'
                                ? 'govuk-tag--yellow'
                                : 'govuk-tag--grey';
                          return (
                            <div key={f.key} className="space-y-1">
                              <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-[#0b0c0c]">{f.label}</label>
                                <span className={`govuk-tag ${pTag}`}>{pf.provenance}</span>
                              </div>
                              <textarea
                                rows={2}
                                disabled={isReadOnly}
                                defaultValue={pf.value}
                                onBlur={async (e) => {
                                  if (e.target.value !== pf.value) {
                                    try {
                                      await api.patchProfile(detail.system.id, [
                                        { field_key: f.key, value: e.target.value, provenance: 'confirmed' },
                                      ]);
                                      await onRefresh();
                                    } catch (err) {
                                      onNotify((err as Error).message, 'err');
                                    }
                                  }
                                }}
                                placeholder={f.placeholder}
                                className="govuk-input w-full px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
