import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Layers,
  Plus,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { BRANCH_CONFIGS, BRANCH_ORDER } from '../domain/branches';
import type {
  BootstrapPayload,
  BranchId,
  PortfolioDashboardPayload,
  ScopingTagDef,
} from '../types/aegis';
import { BranchInsignia } from './BranchInsignia';

interface FrontDoorViewProps {
  bootstrap: BootstrapPayload;
  dashboard: PortfolioDashboardPayload | null;
  onOpenSystem: (systemId: string, focusTab?: string) => void;
  onOpenDashboard: () => void;
  onOpenAssessor: () => void;
  onCreateSystem: (body: {
    name: string;
    branch: BranchId;
    is_joint: boolean;
    programme_id: string | null;
    description: string;
    scoping_tags: string[];
    architecture_notes: string;
  }) => Promise<void>;
}

export function FrontDoorView({
  bootstrap,
  dashboard,
  onOpenSystem,
  onOpenDashboard,
  onOpenAssessor,
  onCreateSystem,
}: FrontDoorViewProps) {
  const [modalBranch, setModalBranch] = useState<BranchId | null>(null);
  const [name, setName] = useState('');
  const [isJoint, setIsJoint] = useState(false);
  const [programmeId, setProgrammeId] = useState('PRG-MODCLOUD');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>(['MOD_CLOUD_OS', 'DEVSECOPS_PIPELINE']);
  const [submitting, setSubmitting] = useState(false);

  const canCreate = !['ASSESSOR_1LA', 'AUDITOR_2LA', 'SRO'].includes(bootstrap.active_persona.role);

  const openModal = (branch: BranchId) => {
    setModalBranch(branch);
    setName('');
    setDescription('');
    setNotes('');
    setIsJoint(branch === 'CYBER');
    setProgrammeId(branch === 'NAVY' ? 'PRG-FLEET-T26' : 'PRG-MODCLOUD');
    setTags(branch === 'ARMY' ? ['MOD_CLOUD_OS', 'TACTICAL_EDGE'] : ['MOD_CLOUD_OS', 'DEVSECOPS_PIPELINE']);
  };

  const toggleTag = (id: string) =>
    setTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleRegister = async () => {
    if (!modalBranch || !name.trim()) return;
    setSubmitting(true);
    try {
      await onCreateSystem({
        name: name.trim(),
        branch: modalBranch,
        is_joint: isJoint,
        programme_id: programmeId || null,
        description: description.trim(),
        scoping_tags: tags,
        architecture_notes: notes.trim(),
      });
      setModalBranch(null);
    } finally {
      setSubmitting(false);
    }
  };

  const systems = dashboard?.systems ?? [];

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-6 space-y-8">
      {/* Hero Banner */}
      <section className="cmd-grid-bg rounded-xl border border-slate-800 p-6 md:p-8 text-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-widest text-amber-400 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" />
              UK MOD SECURE BY DESIGN (JSP 440 LEAFLET 5C) · AI-ACCELERATED CAAT
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
              Speed up the full cyber assurance loop — from system initiation to Statement of Assurance.
            </h1>
            <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
              Register one or multiple systems with automatic <strong className="text-white">Programme Inheritance</strong> &amp;{' '}
              <strong className="text-white">Smart Triage</strong>, verify documents for gaps and staleness in real time, interrogate portfolio risks with the{' '}
              <strong className="text-amber-300">SRO AI Advisor</strong>, and accelerate 1LA/2LA iteration via{' '}
              <strong className="text-emerald-300">1-Click Assessor Pack Dispatch</strong>.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
              >
                Open Executive Portfolio Dashboard
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenAssessor}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors"
              >
                Assessor 1LA/2LA Workbench
              </button>
            </div>
          </div>

          {/* Right: Live Session Status & Role Context */}
          <div className="lg:col-span-4 bg-slate-950/75 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">ACTIVE ABAC PERSONA</span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                {bootstrap.active_persona.role}
              </span>
            </div>
            <div>
              <div className="font-semibold text-white">{bootstrap.active_persona.display_name}</div>
              <div className="text-xs text-slate-400">{bootstrap.active_persona.rank_or_title}</div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 font-mono">
              <div className="bg-slate-900/90 rounded-lg p-2">
                <div className="text-[10px] text-slate-400">SYSTEMS</div>
                <div className="text-lg font-bold text-white tabular-nums">{systems.length}</div>
              </div>
              <div className="bg-slate-900/90 rounded-lg p-2">
                <div className="text-[10px] text-slate-400">BLINDSPOTS</div>
                <div className="text-lg font-bold text-rose-400 tabular-nums">{dashboard?.blindspot_count ?? 0}</div>
              </div>
              <div className="bg-slate-900/90 rounded-lg p-2">
                <div className="text-[10px] text-slate-400">VERIFIED</div>
                <div className="text-lg font-bold text-emerald-400 tabular-nums">
                  {dashboard?.mean_verified_effective_pct ?? 0}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Personal Action Strip: My SME Delegations & Assessor Remediation Tasks */}
      {(bootstrap.my_delegations.length > 0 || bootstrap.my_remediation_tasks.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-slate-100">
                <UserCheck className="w-4 h-4 text-sky-500" />
                My SME Delegated Controls
              </div>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 tabular-nums">
                {bootstrap.my_delegations.length} assigned
              </span>
            </div>
            {bootstrap.my_delegations.length === 0 ? (
              <p className="text-xs text-slate-500">No controls currently delegated to {bootstrap.active_persona.display_name}.</p>
            ) : (
              <div className="space-y-2">
                {bootstrap.my_delegations.slice(0, 3).map((d) => (
                  <button
                    key={`${d.system_id}-${d.control_id}`}
                    type="button"
                    onClick={() => onOpenSystem(d.system_id, 'controls')}
                    className="w-full text-left p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-sky-500/50 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        <span className="font-mono text-sky-600 dark:text-sky-400 mr-1.5">{d.control_id}</span>
                        {d.control_title}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {d.system_name} · {d.note}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-slate-100">
                <ClipboardList className="w-4 h-4 text-amber-500" />
                Assessor Remediation Tasks Waiting
              </div>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 tabular-nums">
                {bootstrap.my_remediation_tasks.length} open
              </span>
            </div>
            {bootstrap.my_remediation_tasks.length === 0 ? (
              <p className="text-xs text-slate-500">All dispatched Assessor remediation actions are closed.</p>
            ) : (
              <div className="space-y-2">
                {bootstrap.my_remediation_tasks.slice(0, 3).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onOpenSystem(t.system_id, 'remediation')}
                    className="w-full text-left p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        <span className="font-mono text-amber-600 dark:text-amber-400 mr-1.5">[{t.priority}]</span>
                        {t.title}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">{t.action_detail}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Aegis Signature 6-Column Asymmetric UK Defence Branch Photography Bento */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              SELECT DEFENCE SERVICE DOMAIN
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Register a New Capability with Branch Policy Grounding &amp; Inheritance
            </h2>
          </div>
          {!canCreate && (
            <span className="text-xs font-mono text-amber-600 dark:text-amber-400">
              Switch to a Delivery Lead or Admin persona to register new systems
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
          {BRANCH_ORDER.map((branchId) => {
            const cfg = BRANCH_CONFIGS[branchId];
            const brSystems = systems.filter((s) => s.system.branch === branchId);
            return (
              <div
                key={branchId}
                className={`${cfg.bentoSpan} group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col`}
              >
                <div className="relative h-48 overflow-hidden bg-slate-950">
                  <img
                    src={cfg.image}
                    alt={cfg.label}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-transparent" />
                  <div className="absolute top-3 right-3 font-mono text-[10px] px-2 py-0.5 rounded bg-slate-950/80 text-slate-200 border border-white/15 tabular-nums">
                    {brSystems.length} {brSystems.length === 1 ? 'SYSTEM' : 'SYSTEMS'}
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-slate-950/75 backdrop-blur-xs border border-white/15 flex items-center justify-center text-white shrink-0">
                      <BranchInsignia branch={branchId} className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-white text-base leading-tight">{cfg.label}</h3>
                      <div className="text-[11px] text-slate-300 truncate">{cfg.authority}</div>
                    </div>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{cfg.description}</p>
                    <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      GATE: {cfg.gateLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canCreate}
                    onClick={() => openModal(branchId)}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 ${cfg.accentBg}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Register {cfg.label} System
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Authorised Systems & Programmes Quick Resume Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              AUTHORISED CAPABILITY REGISTRY
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Resume System Assurance Workspace
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
            <Layers className="w-3.5 h-3.5 text-emerald-500" />
            {bootstrap.programmes.length} Active Parent Programmes
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {systems.map((item) => {
            const cfg = BRANCH_CONFIGS[item.system.branch];
            return (
              <div
                key={item.system.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3 hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`${cfg.accentText}`}>
                        <BranchInsignia branch={item.system.branch} className="w-5 h-5" />
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">{item.system.code}</span>
                    </div>
                    {item.metrics.is_blindspot ? (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30 inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> BLINDSPOT
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> {item.metrics.soa_status}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">{item.system.name}</h3>
                    {item.programme_name && (
                      <div className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                        Inherits: {item.programme_name} ({item.metrics.inherited_verified_count} ctrls)
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-xs tabular-nums">
                    <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] text-slate-500">VERIFIED</div>
                      <div className="font-bold text-slate-900 dark:text-white">{item.metrics.verified_effective_pct}%</div>
                    </div>
                    <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] text-slate-500">SbD MAT</div>
                      <div className="font-bold text-slate-900 dark:text-white">{item.metrics.overall_sbd_maturity}/5</div>
                    </div>
                    <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] text-slate-500">STALE DOCS</div>
                      <div className={`font-bold ${item.metrics.stale_docs_count > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                        {item.metrics.stale_docs_count}
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenSystem(item.system.id)}
                  className="w-full py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 hover:opacity-90 inline-flex items-center justify-center gap-1.5"
                >
                  Open Facilitator Workspace
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* New System Registration Modal (Programme Inheritance + Smart Triage) */}
      {modalBranch && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="cmd-grid-bg px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center text-amber-400">
                  <BranchInsignia branch={modalBranch} className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-amber-400">
                    NEW CAPABILITY INITIATION · {BRANCH_CONFIGS[modalBranch].label}
                  </div>
                  <h2 className="text-base font-bold text-white">Register System with Auto-Inheritance &amp; Smart Triage</h2>
                </div>
              </div>
              <button type="button" onClick={() => setModalBranch(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-mono text-slate-500 mb-1">CAPABILITY / SYSTEM NAME *</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Project Sentinel Littoral Sensor Hub"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input type="checkbox" checked={isJoint} onChange={(e) => setIsJoint(e.target.checked)} />
                    Joint / Multi-Service Overlay
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-500 mb-1">
                  PARENT PROGRAMME / HOSTING PLATFORM (AUTO-INHERIT VERIFIED CONTROLS)
                </label>
                <select
                  value={programmeId}
                  onChange={(e) => setProgrammeId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="">Standalone (No Parent Inheritance)</option>
                  {bootstrap.programmes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code}) — Auto-inherits {p.inheritable_control_ids.length} controls
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-500 mb-1">OPERATIONAL PURPOSE</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short plain-English summary of what this capability does..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-500 mb-1.5">
                  SMART ARCHITECTURAL TRIAGE TAGS (AUTO-TRIMS IRRELEVANT CONTROLS)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {bootstrap.scoping_tags.map((t: ScopingTagDef) => {
                    const active = tags.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTag(t.id)}
                        className={`text-left p-2.5 rounded-lg border text-xs transition-colors ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/10 text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <div className="font-semibold">{t.label}</div>
                        <div className="font-mono text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">{t.trim_summary}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-500 mb-1">
                  ROUGH ENGINEERING NOTES (OPTIONAL — DELIVERY CO-PILOT WILL AUTO-DRAFT FIELDS)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Paste any rough deployment, edge, or security notes..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50 dark:bg-slate-950/60">
              <button type="button" onClick={() => setModalBranch(null)} className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700">
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !name.trim()}
                onClick={handleRegister}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 disabled:opacity-40"
              >
                {submitting ? 'Creating & Auto-Scoping...' : 'Register System & Launch Workspace'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
