import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  Layers,
  Plus,
  UserCheck,
  X,
} from 'lucide-react';
import { BRANCH_CONFIGS, BRANCH_ORDER } from '../domain/branches';
import { ASSURANCE_POLICY_LINKS, FAQ_ITEMS, GLOSSARY_ENTRIES } from '../data/guidance';
import type {
  BootstrapPayload,
  BranchId,
  PortfolioDashboardPayload,
  ScopingTagDef,
} from '../types/aegis';
import { BranchInsignia } from './BranchInsignia';
import type { GuidanceSection } from './GuidanceView';

interface FrontDoorViewProps {
  bootstrap: BootstrapPayload;
  dashboard: PortfolioDashboardPayload | null;
  onOpenSystem: (systemId: string, focusTab?: string) => void;
  onOpenDashboard: () => void;
  onOpenAssessor: () => void;
  onOpenGuidance: (section: GuidanceSection) => void;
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
  onOpenGuidance,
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
    <div>
      {/* GOV.UK Product Masthead (#1d70b8) */}
      <section className="govuk-masthead">
        <div className="max-w-[1440px] mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="font-mono text-xs uppercase tracking-wider text-white/85">
              UK Ministry of Defence · JSP 440 Leaflet 5C (Secure by Design)
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white leading-tight">
              Register, assure and monitor Defence cyber capabilities faster
            </h1>
            <p className="text-base text-white/95 max-w-3xl leading-relaxed">
              Use Aegis CAAT to register one or multiple systems with automatic <strong>Programme Inheritance</strong> and{' '}
              <strong>Smart Triage</strong>, check documents for gaps and staleness before submission, interrogate
              portfolio risks with the <strong>SRO AI Advisor</strong>, and accelerate 1LA/2LA review via{' '}
              <strong>1-Click Remediation Pack Dispatch</strong>.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onOpenDashboard}
                className="bg-white text-[#1d70b8] hover:bg-[#f3f2f1] font-bold text-sm px-4 py-2.5 inline-flex items-center gap-2 border-2 border-transparent shadow-[0_2px_0_#003078]"
              >
                Open Executive Portfolio
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenAssessor}
                className="bg-[#003078] text-white hover:bg-[#0b0c0c] font-bold text-sm px-4 py-2.5 border border-white/30"
              >
                Go to Assessor workbench
              </button>
            </div>
          </div>

          {/* Right: Crisp White GOV.UK Summary Panel */}
          <div className="lg:col-span-4 bg-white text-[#0b0c0c] border-t-4 border-[#0b0c0c] p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#b1b4b6] pb-2">
              <span className="text-xs font-bold uppercase text-[#505a5f]">Active ABAC persona</span>
              <span className="govuk-tag govuk-tag--blue">{bootstrap.active_persona.role}</span>
            </div>
            <div>
              <div className="text-base font-bold text-[#0b0c0c]">{bootstrap.active_persona.display_name}</div>
              <div className="text-xs text-[#505a5f]">{bootstrap.active_persona.rank_or_title}</div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#b1b4b6] font-mono">
              <div className="bg-[#f3f2f1] p-2.5">
                <div className="text-[10px] text-[#505a5f]">SYSTEMS</div>
                <div className="text-xl font-bold text-[#0b0c0c] tabular-nums">{systems.length}</div>
              </div>
              <div className="bg-[#f6d7d2] p-2.5">
                <div className="text-[10px] text-[#942514]">BLINDSPOTS</div>
                <div className="text-xl font-bold text-[#942514] tabular-nums">{dashboard?.blindspot_count ?? 0}</div>
              </div>
              <div className="bg-[#cce2d8] p-2.5">
                <div className="text-[10px] text-[#005a30]">VERIFIED</div>
                <div className="text-xl font-bold text-[#005a30] tabular-nums">
                  {dashboard?.mean_verified_effective_pct ?? 0}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-10">
        {/* Personal Action Strip: My SME Delegations & Assessor Remediation Tasks */}
        {(bootstrap.my_delegations.length > 0 || bootstrap.my_remediation_tasks.length > 0) && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="border border-[#b1b4b6] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#b1b4b6] pb-2.5">
                <div className="flex items-center gap-2 font-bold text-base text-[#0b0c0c]">
                  <UserCheck className="w-4 h-4 text-[#1d70b8]" />
                  My SME delegated controls
                </div>
                <span className="govuk-tag govuk-tag--blue tabular-nums">{bootstrap.my_delegations.length} assigned</span>
              </div>
              {bootstrap.my_delegations.length === 0 ? (
                <p className="text-sm text-[#505a5f]">No controls currently delegated to {bootstrap.active_persona.display_name}.</p>
              ) : (
                <div className="divide-y divide-[#b1b4b6]">
                  {bootstrap.my_delegations.slice(0, 3).map((d) => (
                    <button
                      key={`${d.system_id}-${d.control_id}`}
                      type="button"
                      onClick={() => onOpenSystem(d.system_id, 'controls')}
                      className="w-full text-left py-2.5 hover:bg-[#f3f2f1] px-2 -mx-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#1d70b8] underline truncate">
                          <span className="font-mono mr-1.5">{d.control_id}</span>
                          {d.control_title}
                        </div>
                        <div className="text-xs text-[#505a5f] truncate mt-0.5">
                          {d.system_name} — {d.note}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#1d70b8] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="border border-[#b1b4b6] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#b1b4b6] pb-2.5">
                <div className="flex items-center gap-2 font-bold text-base text-[#0b0c0c]">
                  <ClipboardList className="w-4 h-4 text-[#d4351c]" />
                  Assessor remediation tasks waiting
                </div>
                <span className="govuk-tag govuk-tag--red tabular-nums">{bootstrap.my_remediation_tasks.length} open</span>
              </div>
              {bootstrap.my_remediation_tasks.length === 0 ? (
                <p className="text-sm text-[#505a5f]">All dispatched Assessor remediation actions are closed.</p>
              ) : (
                <div className="divide-y divide-[#b1b4b6]">
                  {bootstrap.my_remediation_tasks.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onOpenSystem(t.system_id, 'remediation')}
                      className="w-full text-left py-2.5 hover:bg-[#f3f2f1] px-2 -mx-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#1d70b8] underline truncate">
                          <span className="govuk-tag govuk-tag--yellow mr-2">{t.priority}</span>
                          {t.title}
                        </div>
                        <div className="text-xs text-[#505a5f] truncate mt-0.5">{t.action_detail}</div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#1d70b8] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* 6-Column Asymmetric UK Defence Branch Launch Grid (GOV.UK Square Cards) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-[#0b0c0c] pb-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#505a5f]">
                Step 1 · Select Defence Service Domain
              </div>
              <h2 className="text-2xl font-bold text-[#0b0c0c] mt-0.5">
                Register a new capability with policy grounding and inheritance
              </h2>
            </div>
            {!canCreate && (
              <span className="govuk-tag govuk-tag--yellow">
                Switch persona to Delivery Lead or Admin to register systems
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5">
            {BRANCH_ORDER.map((branchId) => {
              const cfg = BRANCH_CONFIGS[branchId];
              const brSystems = systems.filter((s) => s.system.branch === branchId);
              return (
                <div
                  key={branchId}
                  className={`${cfg.bentoSpan} border border-[#b1b4b6] bg-white flex flex-col`}
                >
                  <div className="relative h-44 overflow-hidden bg-[#0b0c0c]">
                    <img
                      src={cfg.image}
                      alt={cfg.label}
                      className="w-full h-full object-cover opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0b0c0c]/95 via-[#0b0c0c]/30 to-transparent" />
                    <div className="absolute top-3 right-3 bg-white text-[#0b0c0c] font-mono text-[11px] font-bold px-2 py-0.5 tabular-nums">
                      {brSystems.length} {brSystems.length === 1 ? 'SYSTEM' : 'SYSTEMS'}
                    </div>
                    <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#0b0c0c]/85 border border-white/40 flex items-center justify-center text-white shrink-0">
                        <BranchInsignia branch={branchId} className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-white text-lg leading-tight">{cfg.label}</h3>
                        <div className="text-xs text-white/80 truncate">{cfg.authority}</div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-4 bg-[#f3f2f1]/50">
                    <div className="space-y-2">
                      <p className="text-sm text-[#0b0c0c] leading-relaxed">{cfg.description}</p>
                      <div className="font-mono text-xs text-[#505a5f]">
                        Gate: <strong className="text-[#0b0c0c]">{cfg.gateLabel}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canCreate}
                      onClick={() => openModal(branchId)}
                      className="govuk-btn-primary w-full py-2 px-3 text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                    >
                      <Plus className="w-4 h-4" />
                      Register {cfg.label} system
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Authorised Capability Registry */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-[#0b0c0c] pb-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#505a5f]">
                Authorised Capability Registry
              </div>
              <h2 className="text-2xl font-bold text-[#0b0c0c] mt-0.5">
                Resume an existing system assurance workspace
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#505a5f]">
              <Layers className="w-4 h-4 text-[#00703c]" />
              {bootstrap.programmes.length} active parent programmes
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {systems.map((item) => {
              const cfg = BRANCH_CONFIGS[item.system.branch];
              return (
                <div
                  key={item.system.id}
                  className="border border-[#b1b4b6] border-t-4 border-t-[#1d70b8] bg-white p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={cfg.accentText}>
                          <BranchInsignia branch={item.system.branch} className="w-5 h-5" />
                        </span>
                        <span className="font-mono text-xs text-[#505a5f]">{item.system.code}</span>
                      </div>
                      {item.metrics.is_blindspot ? (
                        <span className="govuk-tag govuk-tag--red">
                          <AlertTriangle className="w-3 h-3" /> Blindspot
                        </span>
                      ) : (
                        <span className="govuk-tag govuk-tag--green">
                          <CheckCircle2 className="w-3 h-3" /> {item.metrics.soa_status}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="font-bold text-base text-[#0b0c0c]">{item.system.name}</h3>
                      {item.programme_name && (
                        <div className="text-xs text-[#00703c] font-semibold mt-0.5">
                          Inherits {item.metrics.inherited_verified_count} verified controls from {item.programme_name}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-xs tabular-nums">
                      <div className="p-2 bg-[#f3f2f1] border border-[#b1b4b6]">
                        <div className="text-[10px] text-[#505a5f]">VERIFIED</div>
                        <div className="text-base font-bold text-[#0b0c0c]">{item.metrics.verified_effective_pct}%</div>
                      </div>
                      <div className="p-2 bg-[#f3f2f1] border border-[#b1b4b6]">
                        <div className="text-[10px] text-[#505a5f]">SbD MAT</div>
                        <div className="text-base font-bold text-[#0b0c0c]">{item.metrics.overall_sbd_maturity}/5</div>
                      </div>
                      <div className="p-2 bg-[#f3f2f1] border border-[#b1b4b6]">
                        <div className="text-[10px] text-[#505a5f]">STALE DOCS</div>
                        <div className={`text-base font-bold ${item.metrics.stale_docs_count > 0 ? 'text-[#d4351c]' : 'text-[#00703c]'}`}>
                          {item.metrics.stale_docs_count}
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenSystem(item.system.id)}
                    className="govuk-btn-secondary w-full py-2 text-sm inline-flex items-center justify-center gap-1.5"
                  >
                    Open facilitator workspace
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Guidance & Reference Links: Glossary & FAQ (SDD v1.4.0 / ADR-0006) */}
        <section
          aria-labelledby="front-door-guidance-heading"
          className="border-t-2 border-[#0b0c0c] pt-6 space-y-4"
        >
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#505a5f]">
              Guidance and reference
            </div>
            <h2 id="front-door-guidance-heading" className="text-2xl font-bold text-[#0b0c0c] mt-0.5">
              Glossary and frequently asked questions
            </h2>
            <p className="text-sm text-[#505a5f] mt-1 max-w-3xl">
              New to UK MOD Secure by Design (JSP 440 Leaflet 5C) or Aegis CAAT? Use the reference sections below
              for plain-English acronym definitions and step-by-step assurance guidance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <a
              href="#glossary"
              onClick={(e) => {
                e.preventDefault();
                onOpenGuidance('glossary');
              }}
              className="group bg-[#f3f2f1] hover:bg-white border border-[#b1b4b6] border-l-4 border-l-[#1d70b8] p-5 flex items-start justify-between gap-4 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#1d70b8] shrink-0" />
                  <span className="govuk-tag govuk-tag--blue">{GLOSSARY_ENTRIES.length} terms</span>
                </div>
                <div className="text-lg font-bold text-[#1d70b8] group-hover:text-[#003078] underline underline-offset-4 decoration-2">
                  Glossary of Defence cyber assurance terms
                </div>
                <p className="text-sm text-[#0b0c0c] leading-relaxed">
                  Searchable A–Z definitions for TLB, SbD, SoA, RBC, PoA&amp;M, 1LA/2LA, CySOC, ABAC, Dual Staleness,
                  Blindspots, and NIST OSCAL 1.1.2.
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-[#1d70b8] shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
            </a>

            <div className="bg-[#f3f2f1] hover:bg-white border border-[#b1b4b6] border-l-4 border-l-[#00703c] p-5 flex flex-col justify-between gap-3 transition-colors">
              <a
                href="#faq"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenGuidance('faq');
                }}
                className="group flex items-start justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-[#00703c] shrink-0" />
                    <span className="govuk-tag govuk-tag--green">{FAQ_ITEMS.length} questions</span>
                    <span className="govuk-tag govuk-tag--blue">{ASSURANCE_POLICY_LINKS.length} policy links</span>
                  </div>
                  <div className="text-lg font-bold text-[#1d70b8] group-hover:text-[#003078] underline underline-offset-4 decoration-2">
                    Frequently asked questions, policies &amp; submission guide
                  </div>
                  <p className="text-sm text-[#0b0c0c] leading-relaxed">
                    Answers on Programme Inheritance, TLB Spider Diagrams, and CySOC blindspots — plus a 5-step guide on
                    how to fill in a submission and links to applicable UK MOD, GOV.UK, and NCSC policies.
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-[#1d70b8] shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
              </a>
              <div className="pt-2 border-t border-[#b1b4b6]/70 flex flex-wrap items-center gap-4 text-xs font-bold">
                <a
                  href="#how-to-submit"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenGuidance('how-to-submit');
                  }}
                  className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2"
                >
                  How to fill in a submission (5 steps)
                </a>
                <a
                  href="#policies-and-documents"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenGuidance('policies-and-documents');
                  }}
                  className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2"
                >
                  Applicable policies &amp; required documents
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* GOV.UK System Registration Modal */}
      {modalBranch && (
        <div className="fixed inset-0 z-50 bg-[#0b0c0c]/75 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-[#0b0c0c] max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#0b0c0c] text-white px-6 py-4 border-b-4 border-[#1d70b8] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <BranchInsignia branch={modalBranch} className="w-6 h-6 text-white" />
                <div>
                  <div className="font-mono text-xs text-[#b1b4b6]">
                    NEW CAPABILITY REGISTRATION · {BRANCH_CONFIGS[modalBranch].label}
                  </div>
                  <h2 className="text-lg font-bold text-white">Register system with inheritance and smart triage</h2>
                </div>
              </div>
              <button type="button" onClick={() => setModalBranch(null)} className="text-white hover:text-[#ffdd00]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-[#0b0c0c] mb-1">Capability or system name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Project Sentinel Littoral Sensor Hub"
                    className="govuk-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-sm font-medium cursor-pointer text-[#0b0c0c]">
                    <input
                      type="checkbox"
                      checked={isJoint}
                      onChange={(e) => setIsJoint(e.target.checked)}
                      className="w-4 h-4 accent-[#0b0c0c]"
                    />
                    Joint / Multi-Service
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0b0c0c] mb-1">
                  Parent programme or hosting platform
                </label>
                <p className="text-xs text-[#505a5f] mb-1.5">
                  Automatically inherits verified platform controls so multi-system teams do not answer them twice.
                </p>
                <select
                  value={programmeId}
                  onChange={(e) => setProgrammeId(e.target.value)}
                  className="govuk-input w-full px-3 py-2 text-sm"
                >
                  <option value="">Standalone (No parent inheritance)</option>
                  {bootstrap.programmes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code}) — Inherits {p.inheritable_control_ids.length} verified controls
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0b0c0c] mb-1">Operational purpose</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short plain-English summary of what this capability does..."
                  className="govuk-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0b0c0c] mb-1">
                  Architectural smart triage tags
                </label>
                <p className="text-xs text-[#505a5f] mb-2">
                  Select all that apply to automatically trim non-applicable baseline controls.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {bootstrap.scoping_tags.map((t: ScopingTagDef) => {
                    const active = tags.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTag(t.id)}
                        className={`text-left p-3 border-2 text-xs transition-colors ${
                          active
                            ? 'border-[#00703c] bg-[#f0f8f4] text-[#0b0c0c]'
                            : 'border-[#b1b4b6] bg-white text-[#0b0c0c] hover:bg-[#f3f2f1]'
                        }`}
                      >
                        <div className="font-bold flex items-center justify-between">
                          <span>{t.label}</span>
                          {active && <span className="govuk-tag govuk-tag--green">Selected</span>}
                        </div>
                        <div className="font-mono text-[11px] text-[#505a5f] mt-1">{t.trim_summary}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#0b0c0c] mb-1">
                  Rough engineering notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Paste any rough deployment, edge, or security notes for Delivery Co-Pilot auto-drafting..."
                  className="govuk-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#b1b4b6] bg-[#f3f2f1] flex items-center justify-end gap-3">
              <button type="button" onClick={() => setModalBranch(null)} className="govuk-btn-secondary px-4 py-2 text-sm">
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !name.trim()}
                onClick={handleRegister}
                className="govuk-btn-primary px-5 py-2 text-sm disabled:opacity-40"
              >
                {submitting ? 'Creating and scoping...' : 'Register system and continue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
