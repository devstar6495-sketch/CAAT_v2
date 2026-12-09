import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Bot,
  CheckCircle2,
  FileText,
  Lock,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import type { AssessorQueueItem, UserPersona } from '../types/aegis';

interface AssessorWorkbenchProps {
  queue: AssessorQueueItem[];
  activePersona: UserPersona;
  initialSystemId?: string | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'ok' | 'err') => void;
}

export function AssessorWorkbench({
  queue,
  activePersona,
  initialSystemId = null,
  onRefresh,
  onNotify,
}: AssessorWorkbenchProps) {
  const [selectedReviewId, setSelectedReviewId] = useState<string>(() => {
    if (initialSystemId) {
      const match = queue.find((q) => q.system.id === initialSystemId);
      if (match) return match.review.id;
    }
    return queue[0]?.review.id ?? '';
  });

  const [decision, setDecision] = useState<'returned' | 'approved-with-conditions' | 'approved' | 'escalated'>('returned');
  const [channels, setChannels] = useState<string[]>(['WORKSPACE', 'EMAIL', 'TEAMS']);
  const [customTitle, setCustomTitle] = useState('');
  const [customDetail, setCustomDetail] = useState('');
  const [customParty, setCustomParty] = useState<'PROJECT_LEAD' | 'ASSURER'>('PROJECT_LEAD');
  const [busyAudit, setBusyAudit] = useState(false);
  const [busyDispatch, setBusyDispatch] = useState(false);

  const canAssess = ['ASSESSOR_1LA', 'AUDITOR_2LA', 'ADMIN'].includes(activePersona.role);

  const selected = useMemo(() => {
    return queue.find((q) => q.review.id === selectedReviewId) ?? queue[0] ?? null;
  }, [queue, selectedReviewId]);

  const toggleChannel = (ch: string) =>
    setChannels((prev) => (prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch]));

  const handleRunAiAudit = async () => {
    if (!selected) return;
    setBusyAudit(true);
    try {
      const res = (await api.runAssessorAiAudit(selected.system.id)) as { review: { id: string } };
      await onRefresh();
      setSelectedReviewId(res.review.id);
      onNotify('Assessor AI Bot refreshed 3-way triangulation & draft Remediation Pack.');
    } catch (err) {
      onNotify((err as Error).message, 'err');
    } finally {
      setBusyAudit(false);
    }
  };

  const handleAddCustomTask = async () => {
    if (!selected || !customTitle.trim()) return;
    try {
      await api.updateAssessorReview(selected.review.id, {
        add_task: {
          party: customParty,
          priority: 'PRE_GATE',
          title: customTitle.trim(),
          action_detail: customDetail.trim() || 'Added manually by 1LA/2LA Assessor during review.',
        },
      });
      setCustomTitle('');
      setCustomDetail('');
      await onRefresh();
      onNotify('Added custom mitigation task to Draft Pack.');
    } catch (err) {
      onNotify((err as Error).message, 'err');
    }
  };

  const handleDispatch = async () => {
    if (!selected) return;
    setBusyDispatch(true);
    try {
      const res = await api.dispatchReview(selected.review.id, {
        assessor_decision: decision,
        notify_channels: channels.length ? channels : ['WORKSPACE'],
      });
      await onRefresh();
      onNotify(
        `1-Click Dispatched! Pushed ${res.dispatched_tasks_count} remediation task(s) to Project Lead workspace & notified via ${channels.join(', ')}.`
      );
    } catch (err) {
      onNotify((err as Error).message, 'err');
    } finally {
      setBusyDispatch(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-6 space-y-5">
      {/* Header Banner */}
      <section className="cmd-grid-bg rounded-xl border border-slate-800 p-5 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
            <Bot className="w-3.5 h-3.5" />
            AGENT 3 · 1LA / 2LA (CyDR &amp; CySAAS) ASSURER-EXCLUSIVE WORKBENCH
          </div>
          <h1 className="text-xl font-bold mt-0.5">
            3-Way Triangulation Audit &amp; Human-Gated Remediation Pack Dispatch
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Review immutable Submission Snapshots alongside AI-flagged document shortfalls &amp; CySOC contradictions, then push structured action packs directly into Project Leads&apos; workspaces with 1 click.
          </p>
        </div>
        {!canAssess && (
          <div className="px-3 py-2 rounded-lg bg-amber-500/20 border border-amber-500/40 text-xs font-mono text-amber-200 flex items-center gap-2">
            <Lock className="w-4 h-4" />
            Read-Only View · Switch persona to Wg Cdr Jenkins (1LA) or Dr Patel (2LA) to dispatch
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT 4 COLS: Priority Triage Queue */}
        <aside className="lg:col-span-4 space-y-2.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 px-1">
            SUBMISSION AUDIT QUEUE ({queue.length})
          </div>
          {queue.map((item) => {
            const active = selected?.review.id === item.review.id;
            const riskCls =
              item.review.overall_risk_rating === 'critical'
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40'
                : item.review.overall_risk_rating === 'high'
                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
            return (
              <button
                key={item.review.id}
                type="button"
                onClick={() => setSelectedReviewId(item.review.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors space-y-2 ${
                  active
                    ? 'border-amber-500 bg-white dark:bg-slate-900 ring-1 ring-amber-500/40'
                    : 'border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 hover:border-slate-400 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="text-slate-500">
                    {item.system.code} · Snap v{item.snapshot?.revision_no ?? 1}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border uppercase font-bold ${riskCls}`}>
                    {item.review.overall_risk_rating}
                  </span>
                </div>
                <div className="font-bold text-sm text-slate-900 dark:text-white">{item.system.name}</div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-500">
                  <span>{item.review.findings.length} Findings</span>
                  <span>·</span>
                  <span>Verified {item.metrics.verified_effective_pct}%</span>
                  <span>·</span>
                  {item.review.dispatched_at ? (
                    <span className="text-emerald-500 font-semibold">DISPATCHED</span>
                  ) : (
                    <span className="text-amber-500 font-semibold">AWAITING DISPATCH</span>
                  )}
                </div>
              </button>
            );
          })}
        </aside>

        {/* RIGHT 8 COLS: Audit Detail & 1-Click Dispatch Desk */}
        <section className="lg:col-span-8 space-y-4">
          {selected ? (
            <>
              {/* Immutable Snapshot Header */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      IMMUTABLE SNAPSHOT v{selected.snapshot?.revision_no ?? 1} · HASH{' '}
                      {selected.snapshot?.snapshot_hash.slice(0, 20) ?? 'locked'}…
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                      {selected.system.name}
                    </h2>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Submitted by {selected.snapshot?.submitted_by ?? 'Delivery Lead'} · Recommended:{' '}
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400 uppercase">
                        {selected.review.recommended_decision}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canAssess || busyAudit}
                    onClick={handleRunAiAudit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    {busyAudit ? 'Running Assessor AI Bot...' : 'Re-Run AI Pre-Audit'}
                  </button>
                </div>

                {/* Executive Synthesis */}
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  <div className="font-mono text-[10px] text-amber-600 dark:text-amber-400 mb-1">
                    ASSESSOR AI EXECUTIVE SYNTHESIS
                  </div>
                  {selected.review.executive_summary}
                </div>

                {/* 3-Way Triangulation Summary Strip */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="font-mono text-[10px] text-sky-500 mb-1">1. SELF-ATTESTATION</div>
                    <div className="text-lg font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                      {selected.metrics.self_attested_pct}% Claimed
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {selected.metrics.auto_drafted_count} unconfirmed AI drafts
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="font-mono text-[10px] text-amber-500 mb-1">2. DOCUMENT EVIDENCE</div>
                    <div className="text-lg font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                      {selected.metrics.stale_docs_count} Stale / {selected.metrics.missing_doc_types.length} Missing
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {selected.documents.map((d) => `${d.doc_type}(${d.gap_score}%)`).join(', ')}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="font-mono text-[10px] text-rose-500 mb-1">3. LIVE CySOC / TENABLE</div>
                    <div className="text-lg font-bold font-mono text-rose-500 tabular-nums">
                      {selected.metrics.unresolved_discrepancies} Contradictions · {selected.metrics.active_critical_cves} CVEs
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Verified Effective: {selected.metrics.verified_effective_pct}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Ranked Audit Findings */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  IDENTIFIED GAPS, CONTRADICTIONS &amp; CITATIONS ({selected.review.findings.length})
                </div>
                {selected.review.findings.map((f) => (
                  <div
                    key={f.id}
                    className={`p-3.5 rounded-lg border text-xs space-y-1 ${
                      f.severity === 'critical'
                        ? 'bg-rose-500/10 border-rose-500/35'
                        : 'bg-amber-500/10 border-amber-500/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="font-bold uppercase inline-flex items-center gap-1">
                        <AlertOctagon className="w-3.5 h-3.5" />
                        [{f.severity}] {f.control_id ? `${f.control_id} · ` : ''}{f.policy_reference}
                      </span>
                      <span className="opacity-75">Citation: {f.evidence_citation}</span>
                    </div>
                    <div className="font-bold text-slate-900 dark:text-white">{f.title}</div>
                    <p className="text-slate-700 dark:text-slate-300">{f.problem_statement}</p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      <strong>Assessor Recommendation:</strong> {f.assurer_recommendation}
                    </p>
                  </div>
                ))}
              </div>

              {/* Dual-Party Mitigations (Aegis Signature Pattern: Project Lead Actions vs Assurer Governance Controls) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-sky-600 dark:text-sky-400">
                      MITIGATIONS PUSHED TO PROJECT LEAD ({selected.review.tasks.filter((t) => t.party === 'PROJECT_LEAD').length})
                    </div>
                    {selected.review.tasks
                      .filter((t) => t.party === 'PROJECT_LEAD')
                      .map((t) => (
                        <div key={t.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className="text-amber-600 dark:text-amber-400 font-bold">{t.priority}</span>
                            <span className="text-slate-500">{t.status}</span>
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-white">{t.title}</div>
                          <div className="text-[11px] text-slate-500">{t.action_detail}</div>
                        </div>
                      ))}
                  </div>

                  <div className="space-y-2">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      ASSURER GOVERNANCE CONTROLS ({selected.review.tasks.filter((t) => t.party === 'ASSURER').length})
                    </div>
                    {selected.review.tasks
                      .filter((t) => t.party === 'ASSURER')
                      .map((t) => (
                        <div key={t.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">{t.priority}</span>
                            <span className="text-slate-500">{t.status}</span>
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-white">{t.title}</div>
                          <div className="text-[11px] text-slate-500">{t.action_detail}</div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Add Custom Task */}
                {canAssess && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-2">
                    <select
                      value={customParty}
                      onChange={(e) => setCustomParty(e.target.value as 'PROJECT_LEAD' | 'ASSURER')}
                      className="md:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-xs"
                    >
                      <option value="PROJECT_LEAD">Project Lead Action</option>
                      <option value="ASSURER">Assurer Control</option>
                    </select>
                    <input
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="Add custom mitigation title..."
                      className="md:col-span-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={customDetail}
                      onChange={(e) => setCustomDetail(e.target.value)}
                      placeholder="Action detail / verification criteria..."
                      className="md:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTask}
                      className="md:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 text-xs font-semibold px-2 py-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                )}
              </div>

              {/* Human-Gated 1-Click Automated Remediation Pack Dispatch */}
              <div className="bg-white dark:bg-slate-900 border border-amber-500/40 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                    <FileText className="w-4 h-4 text-amber-500" />
                    Automated Project Lead Remediation Brief (Human-Gated Dispatch)
                  </div>
                  {selected.review.dispatched_at && (
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Dispatched by {selected.review.dispatched_by} ({selected.review.dispatched_at.slice(0, 16)}Z)
                    </span>
                  )}
                </div>

                <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-200 border border-slate-800 font-mono text-[11px] whitespace-pre-wrap max-h-48 overflow-y-auto">
                  {selected.review.remediation_brief_md}
                </pre>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <select
                      disabled={!canAssess}
                      value={decision}
                      onChange={(e) => setDecision(e.target.value as typeof decision)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
                    >
                      <option value="returned">Return for Remediation (Push Tasks)</option>
                      <option value="approved-with-conditions">Approve with Conditions (Recommend SoA)</option>
                      <option value="approved">Verify &amp; Recommend Full SoA</option>
                      <option value="escalated">Escalate Risk to 2LA / SRO</option>
                    </select>
                    {['WORKSPACE', 'EMAIL', 'TEAMS'].map((ch) => (
                      <label key={ch} className="inline-flex items-center gap-1.5 font-mono text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={channels.includes(ch)}
                          onChange={() => toggleChannel(ch)}
                        />
                        {ch}
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={!canAssess || busyDispatch}
                    onClick={handleDispatch}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {busyDispatch ? 'Dispatching Pack...' : 'Approve & 1-Click Dispatch to Project Lead'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-sm text-slate-500">
              <ShieldAlert className="w-8 h-8 mx-auto mb-2 text-slate-400" />
              No submission snapshots in your authorised queue yet.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
