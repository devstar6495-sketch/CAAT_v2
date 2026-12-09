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

  // Co-Pilot Chat State
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: `Connected to **${detail.system.name}** (${detail.system.code}). Paste rough engineering notes, ask how to satisfy a JSP 440 / JSP 604 control, or click **Run Pre-Check** to pinpoint document shortfalls and telemetry contradictions before submitting to your Assessor.`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);

  // Upload Document Form State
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
      onNotify('Applied AI auto-drafted patches (review & confirm before submission).');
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
      onNotify('Froze immutable Submission Snapshot & triggered Assessor AI Bot pre-audit!');
    } catch (err) {
      onNotify((err as Error).message, 'err');
    } finally {
      setSubmittingSnap(false);
    }
  };

  const plTasks = detail.remediation_tasks.filter((t) => t.party === 'PROJECT_LEAD');
  const openPlTasks = plTasks.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS');

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-4 space-y-3 lg:h-[calc(100dvh-92px)] flex flex-col">
      {/* Contextual Top Toolbar (Aegis Pattern) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 ${branchCfg.accentText}`}>
            <BranchInsignia branch={detail.system.branch} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <select
                aria-label="Switch system in workspace"
                value={detail.system.id}
                onChange={(e) => onSelectSystem(e.target.value)}
                className="font-display font-bold text-sm bg-transparent text-slate-900 dark:text-white focus:outline-none cursor-pointer max-w-[260px] truncate"
              >
                {allSystems.map((s) => (
                  <option key={s.system.id} value={s.system.id} className="bg-white dark:bg-slate-900">
                    {s.system.name} ({s.system.code})
                  </option>
                ))}
              </select>
              {detail.system.is_joint && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300">
                  JOINT
                </span>
              )}
              {detail.metrics.is_blindspot && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-300">
                  BLINDSPOT
                </span>
              )}
            </div>
            <div className="font-mono text-[10px] text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
              <span>{branchCfg.authority}</span>
              <span>·</span>
              <span>Claimed {detail.metrics.self_attested_pct}% / Verified {detail.metrics.verified_effective_pct}%</span>
              {detail.programme && (
                <span className="text-emerald-600 dark:text-emerald-400">
                  · Inherits {detail.metrics.inherited_verified_count} ctrls from {detail.programme.code}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isReadOnly && (
            <span className="font-mono text-[10px] px-2 py-1 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> READ-ONLY ({activePersona.role} SoD)
            </span>
          )}
          <button
            type="button"
            disabled={isReadOnly}
            onClick={onOpenTriage}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Triage ({detail.system.scoping_tags.length})
          </button>
          <button
            type="button"
            onClick={onOpenOscal}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            OSCAL 1.1.2
          </button>
          <button
            type="button"
            disabled={isReadOnly || submittingSnap}
            onClick={handleSubmitSnapshot}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 disabled:opacity-40"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {submittingSnap
              ? 'Freezing & Pre-Auditing...'
              : `Submit Snapshot v${(detail.snapshots[0]?.revision_no ?? 0) + 1}`}
          </button>
        </div>
      </div>

      {/* Desktop Viewport-Locked 12-Col Split Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0">
        {/* LEFT 5 COLS: Agent 1 Delivery Team Co-Pilot */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden min-h-[460px] lg:min-h-0">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/60">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5" /> AGENT 1 · DELIVERY CO-PILOT (GOOGLE ADK)
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Question Assistant &amp; Document Gap Pre-Check
              </div>
            </div>
            <button
              type="button"
              disabled={chatBusy}
              onClick={() => sendCopilot('Run a full pre-submission gap check on my answers and documents.', 'precheck')}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 hover:opacity-90 disabled:opacity-40 shrink-0"
            >
              Run Pre-Check
            </button>
          </div>

          {/* Transcript */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-3.5 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-8 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                    : 'mr-2 bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.text}</div>
                {m.meta && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        <Cpu className="w-3 h-3" /> {m.meta.engine}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300">
                        {m.meta.grounding_state}
                      </span>
                    </div>
                    {m.meta.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {m.meta.citations.map((c) => (
                          <span key={c} className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800">
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                    {(m.meta.profile_patches.length > 0 || m.meta.control_patches.length > 0) && !isReadOnly && (
                      <button
                        type="button"
                        onClick={() => handleApplyPatches(m.meta!)}
                        className="w-full py-1.5 rounded-md text-[11px] font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950"
                      >
                        Apply {m.meta.profile_patches.length + m.meta.control_patches.length} Auto-Draft Patch(es)
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {chatBusy && (
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-emerald-500 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                Checking policy corpus, evidence chunks &amp; CySOC telemetry...
              </div>
            )}
          </div>

          {/* Starter Prompt Chips + Composer */}
          <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex gap-1.5 overflow-x-auto bg-slate-50 dark:bg-slate-950/40">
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
                className="shrink-0 text-[11px] px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-amber-500"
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
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2 bg-slate-50 dark:bg-slate-950/60"
          >
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Paste notes or ask Co-Pilot to help with controls/docs..."
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={chatBusy || !chatInput.trim()}
              className="px-3 py-2 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 text-xs font-semibold disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </section>

        {/* RIGHT 7 COLS: 7-Principle SbD Strip + 4 Segmented Detail Tabs */}
        <section className="lg:col-span-7 flex flex-col gap-3 min-h-0">
          {/* Always-Visible 7-Principle JSP 440 SbD Readiness Strip */}
          <div className="grid grid-cols-7 gap-1.5 shrink-0">
            {detail.metrics.sbd_principles.map((p) => {
              const ragCls =
                p.rag === 'GREEN'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : p.rag === 'AMBER'
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300';
              return (
                <div
                  key={p.id}
                  title={`${p.code}: ${p.title} (${p.controls_verified}/${p.controls_applicable} verified)`}
                  className={`p-2 rounded-lg border text-center font-mono ${ragCls}`}
                >
                  <div className="text-[10px] font-bold">{p.code}</div>
                  <div className="text-sm font-extrabold tabular-nums mt-0.5">{p.maturity}</div>
                  <div className="text-[9px] opacity-80 truncate">{p.discrepancy_count > 0 ? `${p.discrepancy_count} Flag` : p.rag}</div>
                </div>
              );
            })}
          </div>

          {/* Segmented Tab Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex-1 flex flex-col overflow-hidden min-h-0">
            <div className="px-4 pt-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-4 overflow-x-auto shrink-0">
              {[
                { id: 'documents', label: `Evidence & Doc Gaps (${detail.documents.length})`, badge: detail.metrics.stale_docs_count + detail.metrics.missing_doc_types.length },
                { id: 'controls', label: `Scoped Controls (${detail.metrics.applicable_count}/108)`, badge: detail.metrics.unresolved_discrepancies },
                { id: 'remediation', label: `Assessor Remediation Inbox (${openPlTasks.length})`, badge: openPlTasks.length },
                { id: 'profile', label: 'Capability Profile (12)', badge: detail.metrics.auto_drafted_count },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id as typeof subTab)}
                  className={`pb-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors flex items-center gap-1.5 ${
                    subTab === t.id
                      ? 'border-amber-500 text-slate-950 dark:text-white'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.badge > 0 && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-300 tabular-nums">
                      {t.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Tab Content Area (Independently Scrollable) */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* TAB: EVIDENCE DOCUMENTS & AI GAP CHECKER */}
              {subTab === 'documents' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        Submitted Evidence Vault &amp; AI Gap/Freshness Evaluator
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Upload HLD, ITHC, DPIA, DR Plan, or CycloneDX SBOMs to inspect clause shortfalls and staleness before submission.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => setShowUpload((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 disabled:opacity-40"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      {showUpload ? 'Close Uploader' : 'Upload / Paste Evidence'}
                    </button>
                  </div>

                  {/* Missing Core Document Alert Banner */}
                  {detail.metrics.missing_doc_types.length > 0 && (
                    <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/35 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                        <span>
                          <strong>Missing Baseline Artefacts:</strong>{' '}
                          <span className="font-mono">{detail.metrics.missing_doc_types.join(', ')}</span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const dt = detail.metrics.missing_doc_types[0];
                          sendCopilot(`Draft the core sections we need for our missing ${dt} artefact.`, 'draft-section', dt);
                        }}
                        className="font-mono text-[11px] px-2 py-1 rounded bg-amber-400 text-slate-950 font-semibold"
                      >
                        Draft {detail.metrics.missing_doc_types[0]} in Co-Pilot
                      </button>
                    </div>
                  )}

                  {/* Uploader Form */}
                  {showUpload && (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-300 dark:border-slate-700 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block font-mono text-[10px] text-slate-500 mb-1">DOCUMENT TYPE</label>
                          <select
                            value={docType}
                            onChange={(e) => setDocType(e.target.value as DocType)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                          >
                            {DOC_TYPES.map((dt) => (
                              <option key={dt} value={dt}>{dt}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block font-mono text-[10px] text-slate-500 mb-1">TITLE *</label>
                          <input
                            value={docTitle}
                            onChange={(e) => setDocTitle(e.target.value)}
                            placeholder="e.g., Bowman OS HLD v2.0"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[10px] text-slate-500 mb-1">VERSION</label>
                          <input
                            value={docVersion}
                            onChange={(e) => setDocVersion(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] text-slate-500 mb-1">
                          ATTACH FILE (PDF / MARKDOWN / CYCLONEDX JSON) OR PASTE TEXT BELOW
                        </label>
                        <input
                          type="file"
                          accept=".pdf,.md,.txt,.json"
                          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                          className="text-xs text-slate-600 dark:text-slate-300"
                        />
                      </div>
                      <textarea
                        rows={4}
                        value={docText}
                        onChange={(e) => setDocText(e.target.value)}
                        placeholder="Paste document sections here to run immediate clause-level gap & contradiction analysis..."
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono"
                      />
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setShowUpload(false)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700">
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={uploadingDoc || !docTitle.trim()}
                          onClick={handleUploadDoc}
                          className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
                        >
                          {uploadingDoc ? 'Parsing & Scoring...' : 'Ingest & Run Gap Analysis'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Document Cards */}
                  <div className="space-y-3">
                    {detail.documents.map((doc) => {
                      const freshBadge =
                        doc.freshness_status === 'CURRENT'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          : doc.freshness_status === 'EXPIRING_SOON'
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40';
                      return (
                        <div
                          key={doc.id}
                          className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              <FileText className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" />
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-bold">
                                    {doc.doc_type}
                                  </span>
                                  <span className="text-xs font-bold text-slate-900 dark:text-white">{doc.title}</span>
                                  <span className="font-mono text-[10px] text-slate-500">v{doc.version}</span>
                                  {doc.programme_id && (
                                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                      INHERITED FROM PROGRAMME
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[10px] text-slate-500 mt-0.5">
                                  {doc.filename} · {doc.freshness_reason}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${freshBadge}`}>
                                {doc.freshness_status}
                              </span>
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-900 text-white dark:bg-slate-800 tabular-nums">
                                Score {doc.gap_score}%
                              </span>
                              {!isReadOnly && doc.system_id && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await api.deleteDocument(detail.system.id, doc.id);
                                    await onRefresh();
                                  }}
                                  className="p-1 text-slate-400 hover:text-rose-500"
                                  title="Delete document"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Clause-Level Gap Findings */}
                          {doc.gap_findings.length > 0 ? (
                            <div className="space-y-1.5 pl-6">
                              {doc.gap_findings.map((gf, i) => (
                                <div
                                  key={i}
                                  className={`p-2.5 rounded-lg border text-xs ${
                                    gf.status === 'CONTRADICTORY'
                                      ? 'bg-rose-500/10 border-rose-500/35 text-rose-800 dark:text-rose-200'
                                      : 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                                    <span className="font-bold">
                                      [{gf.status} · {gf.severity}] {gf.control_id} · {gf.policy_reference}
                                    </span>
                                    {gf.cited_page && (
                                      <span>
                                        p.{gf.cited_page} {gf.cited_section ? `· ${gf.cited_section}` : ''}
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-1">{gf.summary}</div>
                                  <div className="text-[11px] opacity-85 mt-1">
                                    <strong>Fix:</strong> {gf.recommendation}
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
                                className="text-[11px] font-mono text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                              >
                                <Sparkles className="w-3 h-3" /> Draft missing section in Delivery Co-Pilot
                              </button>
                            </div>
                          ) : (
                            <div className="pl-6 text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              All mapped policy clauses satisfied with verifiable citations.
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB: SCOPED 108 CONTROLS (Smart Accordion + SME Delegation + Discrepancy Banners) */}
              {subTab === 'controls' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedDomain}
                      onChange={(e) => setSelectedDomain(e.target.value)}
                      className="rounded-lg text-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5"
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
                      className="flex-1 min-w-[160px] rounded-lg text-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['ALL', 'All'],
                        ['FLAGGED', 'Discrepancies'],
                        ['INCOMPLETE', 'Needs Attention'],
                        ['DELEGATED', 'SME Delegated'],
                        ['INHERITED', `Inherited (${detail.metrics.inherited_verified_count})`],
                        ['AUTO_NA', `Auto-N/A (${detail.metrics.auto_na_count})`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCtrlFilter(id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors ${
                          ctrlFilter === id
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 border-slate-900 dark:border-slate-100'
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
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
                          className={`rounded-lg border overflow-hidden ${
                            isFlagged
                              ? 'border-rose-500/50 bg-rose-500/5'
                              : resp?.scope_state === 'INHERITED_VERIFIED'
                                ? 'border-emerald-500/30 bg-emerald-500/5'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedCtrls((prev) => ({ ...prev, [ctrl.id]: !isOpen }))}
                            className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isOpen ? <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />}
                              <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400">{ctrl.id}</span>
                              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{ctrl.title}</span>
                              <span className="hidden sm:inline font-mono text-[10px] text-slate-500">{ctrl.reference}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
                              {delegatedUser && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300">
                                  SME: {delegatedUser.display_name.split(' ')[1] || delegatedUser.display_name}
                                </span>
                              )}
                              {resp?.provenance === 'auto-drafted' && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300">
                                  AUTO-DRAFTED
                                </span>
                              )}
                              {alert && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-600 dark:text-rose-300">
                                  {alert.status === 'WAIVED_BY_RBC' ? 'WAIVED RBC' : 'CySOC FLAG'}
                                </span>
                              )}
                              <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {resp?.scope_state === 'AUTO_NOT_APPLICABLE'
                                  ? 'AUTO-N/A'
                                  : resp?.scope_state === 'INHERITED_VERIFIED'
                                    ? 'INHERITED'
                                    : resp?.claim_status ?? 'UNANSWERED'}
                              </span>
                            </div>
                          </button>

                          {isOpen && resp && (
                            <div className="px-4 pb-3.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/70 space-y-2.5 text-xs">
                              {alert && (
                                <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-800 dark:text-rose-200 flex items-start gap-2">
                                  <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                                  <div>
                                    <div className="font-semibold">{alert.finding_title} ({alert.source})</div>
                                    <div className="font-mono text-[11px] mt-0.5">
                                      Observed: {alert.observed_value} · Expected: {alert.expected_value} · Status: {alert.status}
                                    </div>
                                  </div>
                                </div>
                              )}
                              <p className="text-slate-700 dark:text-slate-300">{ctrl.prompt}</p>
                              <p className="text-[11px] text-slate-500">Guidance: {ctrl.guidance}</p>

                              {resp.scope_state === 'AUTO_NOT_APPLICABLE' ? (
                                <div className="p-2.5 rounded bg-slate-100 dark:bg-slate-900 font-mono text-[11px] text-slate-500 flex items-center justify-between">
                                  <span>{resp.scope_reason}</span>
                                  <button type="button" onClick={onOpenTriage} className="text-amber-500 hover:underline">
                                    Adjust Triage
                                  </button>
                                </div>
                              ) : resp.scope_state === 'INHERITED_VERIFIED' ? (
                                <div className="p-2.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] flex items-center gap-2">
                                  <Layers className="w-3.5 h-3.5" />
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
                                          className={`px-2 py-1 rounded text-[10px] font-mono border disabled:opacity-40 ${
                                            resp.claim_status === st
                                              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 border-slate-900'
                                              : 'border-slate-300 dark:border-slate-700'
                                          }`}
                                        >
                                          {st}
                                        </button>
                                      ))}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <UserPlus className="w-3.5 h-3.5 text-sky-500" />
                                      <select
                                        disabled={isReadOnly}
                                        value={resp.delegated_to_user_id ?? ''}
                                        onChange={(e) => handleDelegate(ctrl.id, e.target.value)}
                                        className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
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
                                    placeholder="Evidence statement & justification (auto-confirms on blur)..."
                                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs disabled:opacity-60"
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
                                    className="w-full rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1 text-[11px] font-mono text-slate-500"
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

              {/* TAB: ASSESSOR REMEDIATION INBOX (Closed Feedback Loop!) */}
              {subTab === 'remediation' && (
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Assessor-Dispatched Remediation Actions ({plTasks.length})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Action items pushed directly here via 1LA/2LA 1-Click Dispatch. Address each task and submit a new immutable Snapshot to close the loop.
                    </div>
                  </div>
                  {plTasks.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                      <ClipboardCheck className="w-6 h-6 mx-auto mb-2 text-emerald-500" />
                      No dispatched Assessor remediation tasks open for {detail.system.name}.
                    </div>
                  ) : (
                    plTasks.map((t) => (
                      <div
                        key={t.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="space-y-1 max-w-xl">
                          <div className="flex items-center gap-2 font-mono text-[10px]">
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold ${
                                t.priority === 'IMMEDIATE'
                                  ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300'
                                  : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                              }`}
                            >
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
                                className="text-sky-600 dark:text-sky-400 hover:underline"
                              >
                                Jump to {t.control_id}
                              </button>
                            )}
                            <span className="text-slate-500">Due {t.due_at?.slice(0, 10) ?? 'TBD'}</span>
                          </div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{t.title}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">{t.action_detail}</div>
                        </div>
                        <select
                          disabled={isReadOnly}
                          value={t.status}
                          onChange={async (e) => {
                            await api.updateTaskStatus(t.id, e.target.value);
                            await onRefresh();
                            onNotify(`Task ${t.id} marked ${e.target.value}.`);
                          }}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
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

              {/* TAB: CAPABILITY PROFILE (Aegis 12 Fields with Provenance) */}
              {subTab === 'profile' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-slate-500">
                      Human-confirmed fields are protected from silent AI overwrites (`409 Provenance Guard`).
                    </div>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={handleConfirmAll}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                      >
                        <Check className="w-3.5 h-3.5" /> Confirm All Drafted
                      </button>
                    )}
                  </div>
                  {PROFILE_SECTIONS.map((sec) => (
                    <div key={sec.title} className="space-y-2.5">
                      <div className="font-mono text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800 pb-1">
                        {sec.title}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {sec.fields.map((f) => {
                          const pf = detail.system.profile[f.key] ?? { value: '', provenance: 'empty', updated_at: '', source_note: '' };
                          const pBadge =
                            pf.provenance === 'confirmed'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : pf.provenance === 'auto-drafted'
                                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500';
                          return (
                            <div key={f.key} className="space-y-1">
                              <div className="flex items-center justify-between">
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{f.label}</label>
                                <span className={`font-mono text-[9px] uppercase px-1.5 py-0.5 rounded ${pBadge}`}>
                                  {pf.provenance}
                                </span>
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
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs disabled:opacity-60"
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
