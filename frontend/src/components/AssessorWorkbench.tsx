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
      onNotify('Assessor AI Bot refreshed 3-way triangulation and draft Remediation Pack.');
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
        `1-Click Dispatched! Pushed ${res.dispatched_tasks_count} remediation task(s) to Project Lead workspace and notified via ${channels.join(', ')}.`
      );
    } catch (err) {
      onNotify((err as Error).message, 'err');
    } finally {
      setBusyDispatch(false);
    }
  };

  return (
    <div>
      {/* GOV.UK Masthead */}
      <section className="govuk-masthead">
        <div className="max-w-[1440px] mx-auto px-4 py-6 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl space-y-1.5">
            <div className="font-mono text-xs uppercase tracking-wider text-white/85 flex items-center gap-1.5">
              <Bot className="w-4 h-4" />
              AGENT 3 · 1LA / 2LA (CyDR &amp; CySAAS) ASSURER-EXCLUSIVE WORKBENCH
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">
              3-way triangulation audit and human-gated remediation dispatch
            </h1>
            <p className="text-sm text-white/95">
              Review immutable Submission Snapshots alongside AI-flagged document shortfalls and CySOC contradictions, then push structured action packs directly into Project Leads&apos; workspaces with one click.
            </p>
          </div>
          {!canAssess && (
            <div className="bg-[#fff7bf] text-[#594d00] border-2 border-[#0b0c0c] px-3.5 py-2.5 text-xs font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              Read-only view · Switch persona to Wg Cdr Jenkins (1LA) or Dr Patel (2LA) to dispatch
            </div>
          )}
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT 4 COLS: Priority Triage Queue */}
        <aside className="lg:col-span-4 space-y-2.5">
          <div className="text-xs font-bold uppercase text-[#505a5f] border-b-2 border-[#0b0c0c] pb-1.5">
            Submission audit queue ({queue.length})
          </div>
          {queue.map((item) => {
            const active = selected?.review.id === item.review.id;
            const riskTag =
              item.review.overall_risk_rating === 'critical'
                ? 'govuk-tag--red'
                : item.review.overall_risk_rating === 'high'
                  ? 'govuk-tag--yellow'
                  : 'govuk-tag--green';
            return (
              <button
                key={item.review.id}
                type="button"
                onClick={() => setSelectedReviewId(item.review.id)}
                className={`w-full text-left p-4 border transition-colors space-y-2 ${
                  active
                    ? 'border-[#1d70b8] border-l-8 bg-[#f4f8fb]'
                    : 'border-[#b1b4b6] bg-white hover:bg-[#f3f2f1]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-[#505a5f]">
                    {item.system.code} · Snap v{item.snapshot?.revision_no ?? 1}
                  </span>
                  <span className={`govuk-tag ${riskTag}`}>{item.review.overall_risk_rating}</span>
                </div>
                <div className="font-bold text-sm text-[#0b0c0c]">{item.system.name}</div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#505a5f]">
                  <span>{item.review.findings.length} Findings</span>
                  <span>·</span>
                  <span>Verified {item.metrics.verified_effective_pct}%</span>
                  <span>·</span>
                  {item.review.dispatched_at ? (
                    <span className="text-[#00703c] font-bold">DISPATCHED</span>
                  ) : (
                    <span className="text-[#942514] font-bold">AWAITING DISPATCH</span>
                  )}
                </div>
              </button>
            );
          })}
        </aside>

        {/* RIGHT 8 COLS: Audit Detail & 1-Click Dispatch Desk */}
        <section className="lg:col-span-8 space-y-5">
          {selected ? (
            <>
              <div className="bg-white border border-[#b1b4b6] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#b1b4b6] pb-3">
                  <div>
                    <div className="font-mono text-xs font-bold text-[#00703c] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      IMMUTABLE SNAPSHOT v{selected.snapshot?.revision_no ?? 1} · HASH{' '}
                      {selected.snapshot?.snapshot_hash.slice(0, 20) ?? 'locked'}…
                    </div>
                    <h2 className="text-xl font-bold text-[#0b0c0c] mt-0.5">{selected.system.name}</h2>
                    <div className="text-xs text-[#505a5f] mt-0.5">
                      Submitted by <strong>{selected.snapshot?.submitted_by ?? 'Delivery Lead'}</strong> · Recommended:{' '}
                      <span className="govuk-tag govuk-tag--yellow">{selected.review.recommended_decision}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canAssess || busyAudit}
                    onClick={handleRunAiAudit}
                    className="govuk-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-40"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#1d70b8]" />
                    {busyAudit ? 'Running Assessor AI...' : 'Re-run AI pre-audit'}
                  </button>
                </div>

                <div className="govuk-inset govuk-inset--blue text-sm text-[#0b0c0c] leading-relaxed">
                  <div className="font-mono text-[11px] font-bold text-[#144e81] mb-1">
                    ASSESSOR AI EXECUTIVE SYNTHESIS
                  </div>
                  {selected.review.executive_summary}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-[#f3f2f1] border border-[#b1b4b6]">
                    <div className="font-mono text-[10px] font-bold text-[#1d70b8] mb-1">1. SELF-ATTESTATION</div>
                    <div className="text-lg font-bold font-mono text-[#0b0c0c] tabular-nums">
                      {selected.metrics.self_attested_pct}% Claimed
                    </div>
                    <div className="text-xs text-[#505a5f]">{selected.metrics.auto_drafted_count} unconfirmed AI drafts</div>
                  </div>
                  <div className="p-3 bg-[#f3f2f1] border border-[#b1b4b6]">
                    <div className="font-mono text-[10px] font-bold text-[#594d00] mb-1">2. DOCUMENT EVIDENCE</div>
                    <div className="text-lg font-bold font-mono text-[#0b0c0c] tabular-nums">
                      {selected.metrics.stale_docs_count} Stale / {selected.metrics.missing_doc_types.length} Missing
                    </div>
                    <div className="text-xs text-[#505a5f] truncate">
                      {selected.documents.map((d) => `${d.doc_type}(${d.gap_score}%)`).join(', ')}
                    </div>
                  </div>
                  <div className="p-3 bg-[#f6d7d2]/60 border border-[#d4351c]">
                    <div className="font-mono text-[10px] font-bold text-[#942514] mb-1">3. LIVE CySOC / TENABLE</div>
                    <div className="text-lg font-bold font-mono text-[#942514] tabular-nums">
                      {selected.metrics.unresolved_discrepancies} Contradictions · {selected.metrics.active_critical_cves} CVEs
                    </div>
                    <div className="text-xs text-[#0b0c0c]">Verified Effective: {selected.metrics.verified_effective_pct}%</div>
                  </div>
                </div>
              </div>

              {/* Ranked Audit Findings */}
              <div className="bg-white border border-[#b1b4b6] p-5 space-y-3">
                <div className="text-sm font-bold text-[#0b0c0c] border-b border-[#b1b4b6] pb-2">
                  Identified gaps, contradictions and citations ({selected.review.findings.length})
                </div>
                {selected.review.findings.map((f) => (
                  <div
                    key={f.id}
                    className={`govuk-inset text-xs space-y-1 ${
                      f.severity === 'critical' ? 'govuk-inset--red' : 'govuk-inset--yellow'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-bold text-[#0b0c0c]">
                      <span className="uppercase inline-flex items-center gap-1">
                        <AlertOctagon className="w-3.5 h-3.5 text-[#d4351c]" />
                        [{f.severity}] {f.control_id ? `${f.control_id} · ` : ''}{f.policy_reference}
                      </span>
                      <span className="text-[#505a5f]">Citation: {f.evidence_citation}</span>
                    </div>
                    <div className="font-bold text-sm text-[#0b0c0c]">{f.title}</div>
                    <p className="text-[#0b0c0c]">{f.problem_statement}</p>
                    <p className="text-xs text-[#005a30]">
                      <strong>Assessor recommendation:</strong> {f.assurer_recommendation}
                    </p>
                  </div>
                ))}
              </div>

              {/* Dual-Party Mitigations */}
              <div className="bg-white border border-[#b1b4b6] p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase text-[#1d70b8] border-b border-[#b1b4b6] pb-1">
                      Mitigations pushed to project lead ({selected.review.tasks.filter((t) => t.party === 'PROJECT_LEAD').length})
                    </div>
                    {selected.review.tasks
                      .filter((t) => t.party === 'PROJECT_LEAD')
                      .map((t) => (
                        <div key={t.id} className="p-3 bg-[#f3f2f1] border border-[#b1b4b6] text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="govuk-tag govuk-tag--red">{t.priority}</span>
                            <span className="font-mono text-[10px] text-[#505a5f]">{t.status}</span>
                          </div>
                          <div className="font-bold text-[#0b0c0c]">{t.title}</div>
                          <div className="text-xs text-[#505a5f]">{t.action_detail}</div>
                        </div>
                      ))}
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase text-[#00703c] border-b border-[#b1b4b6] pb-1">
                      Assurer governance controls ({selected.review.tasks.filter((t) => t.party === 'ASSURER').length})
                    </div>
                    {selected.review.tasks
                      .filter((t) => t.party === 'ASSURER')
                      .map((t) => (
                        <div key={t.id} className="p-3 bg-[#f0f8f4] border border-[#00703c]/40 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="govuk-tag govuk-tag--green">{t.priority}</span>
                            <span className="font-mono text-[10px] text-[#505a5f]">{t.status}</span>
                          </div>
                          <div className="font-bold text-[#0b0c0c]">{t.title}</div>
                          <div className="text-xs text-[#505a5f]">{t.action_detail}</div>
                        </div>
                      ))}
                  </div>
                </div>

                {canAssess && (
                  <div className="pt-3 border-t border-[#b1b4b6] grid grid-cols-1 md:grid-cols-12 gap-2">
                    <select
                      value={customParty}
                      onChange={(e) => setCustomParty(e.target.value as 'PROJECT_LEAD' | 'ASSURER')}
                      className="govuk-input md:col-span-3 px-2 py-1.5 text-xs"
                    >
                      <option value="PROJECT_LEAD">Project Lead Action</option>
                      <option value="ASSURER">Assurer Control</option>
                    </select>
                    <input
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="Add custom mitigation title..."
                      className="govuk-input md:col-span-4 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={customDetail}
                      onChange={(e) => setCustomDetail(e.target.value)}
                      placeholder="Action detail / verification criteria..."
                      className="govuk-input md:col-span-3 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTask}
                      className="govuk-btn-secondary md:col-span-2 inline-flex items-center justify-center gap-1 text-xs px-2 py-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                )}
              </div>

              {/* Human-Gated 1-Click Automated Remediation Pack Dispatch */}
              <div className="bg-white border-2 border-[#0b0c0c] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-base text-[#0b0c0c]">
                    <FileText className="w-4 h-4 text-[#1d70b8]" />
                    Automated Project Lead Remediation Brief (Human-Gated Dispatch)
                  </div>
                  {selected.review.dispatched_at && (
                    <span className="govuk-tag govuk-tag--green inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Dispatched by {selected.review.dispatched_by} ({selected.review.dispatched_at.slice(0, 16)}Z)
                    </span>
                  )}
                </div>

                <pre className="p-3.5 bg-[#f3f2f1] text-[#0b0c0c] border border-[#b1b4b6] font-mono text-xs whitespace-pre-wrap max-h-48 overflow-y-auto">
                  {selected.review.remediation_brief_md}
                </pre>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <select
                      disabled={!canAssess}
                      value={decision}
                      onChange={(e) => setDecision(e.target.value as typeof decision)}
                      className="govuk-input px-3 py-2 text-xs font-bold"
                    >
                      <option value="returned">Return for remediation (push tasks)</option>
                      <option value="approved-with-conditions">Approve with conditions (recommend SoA)</option>
                      <option value="approved">Verify and recommend full SoA</option>
                      <option value="escalated">Escalate risk to 2LA / SRO</option>
                    </select>
                    {['WORKSPACE', 'EMAIL', 'TEAMS'].map((ch) => (
                      <label key={ch} className="inline-flex items-center gap-1.5 font-mono text-xs cursor-pointer font-semibold">
                        <input
                          type="checkbox"
                          checked={channels.includes(ch)}
                          onChange={() => toggleChannel(ch)}
                          className="w-4 h-4 accent-[#0b0c0c]"
                        />
                        {ch}
                      </label>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={!canAssess || busyDispatch}
                    onClick={handleDispatch}
                    className="govuk-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {busyDispatch ? 'Dispatching pack...' : 'Approve and 1-click dispatch to Project Lead'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 border border-[#b1b4b6] bg-white text-center text-sm text-[#505a5f]">
              <ShieldAlert className="w-8 h-8 mx-auto mb-2 text-[#505a5f]" />
              No submission snapshots in your authorised queue yet.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
