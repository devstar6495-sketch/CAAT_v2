import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Award,
  Bot,
  CalendarClock,
  CheckCircle2,
  Download,
  FileWarning,
  Filter,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { BRANCH_CONFIGS, BRANCH_ORDER } from '../domain/branches';
import type {
  AssuranceDomainDef,
  HeatmapCell,
  PortfolioDashboardPayload,
  Programme,
  SystemWithMetrics,
  TlbCatalogItem,
} from '../types/aegis';
import { BranchInsignia } from './BranchInsignia';
import { TlbSbdSpiderSection } from './TlbSbdSpiderSection';

interface ExecutiveDashboardProps {
  dashboard: PortfolioDashboardPayload;
  programmes: Programme[];
  domains: AssuranceDomainDef[];
  tlbCatalog: TlbCatalogItem[];
  filters: {
    branch: string;
    tlb_code: string;
    programme_id: string;
    blindspot_only: boolean;
    q: string;
  };
  onChangeFilters: (next: {
    branch: string;
    tlb_code: string;
    programme_id: string;
    blindspot_only: boolean;
    q: string;
  }) => void;
  onOpenWorkspace: (systemId: string, domainId?: string) => void;
  onOpenAssessor: (systemId: string) => void;
  onOpenSroAdvisor: (focusSystemId?: string | null, focusSystemName?: string | null) => void;
  onOpenSignOff: (item: SystemWithMetrics) => void;
  onApproveRbc: (caseId: string) => Promise<void>;
  onResetSeed: () => Promise<void>;
}

function RadialGauge({
  value,
  label,
  sublabel,
  tone,
}: {
  value: number;
  label: string;
  sublabel: string;
  tone: 'green' | 'amber' | 'red' | 'blue';
}) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  const dash = circ - (Math.min(100, Math.max(0, value)) / 100) * circ;
  const stroke =
    tone === 'green'
      ? '#00703c'
      : tone === 'amber'
        ? '#f47738'
        : tone === 'red'
          ? '#d4351c'
          : '#1d70b8';

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-24 h-24">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r={r} fill="none" stroke="#e5e7eb" strokeWidth="9" />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={stroke}
            strokeWidth="9"
            strokeDasharray={circ}
            strokeDashoffset={dash}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
          <span className="text-lg font-bold text-[#0b0c0c] tabular-nums">{value}%</span>
          <span className="text-[9px] uppercase tracking-wider text-[#505a5f]">{sublabel}</span>
        </div>
      </div>
      <div className="text-xs font-bold text-[#0b0c0c] mt-1 text-center">{label}</div>
    </div>
  );
}

export function ExecutiveDashboard({
  dashboard,
  programmes,
  domains,
  tlbCatalog,
  filters,
  onChangeFilters,
  onOpenWorkspace,
  onOpenAssessor,
  onOpenSroAdvisor,
  onOpenSignOff,
  onApproveRbc,
  onResetSeed,
}: ExecutiveDashboardProps) {
  const [selectedSystemId, setSelectedSystemId] = useState<string>(
    dashboard.systems[0]?.system.id ?? ''
  );
  const [pickerCell, setPickerCell] = useState<HeatmapCell | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const canSroSign = dashboard.persona.role === 'SRO' || dashboard.persona.role === 'ADMIN';

  const selectedItem = useMemo(() => {
    return (
      dashboard.systems.find((s) => s.system.id === selectedSystemId) ??
      dashboard.systems[0] ??
      null
    );
  }, [dashboard.systems, selectedSystemId]);

  const selectedAlerts = useMemo(() => {
    if (!selectedItem) return [];
    return dashboard.telemetry_alerts.filter((a) => a.system_id === selectedItem.system.id);
  }, [dashboard.telemetry_alerts, selectedItem]);

  const heatmapLookup = useMemo(() => {
    const map = new Map<string, HeatmapCell>();
    for (const c of dashboard.heatmap) {
      map.set(`${c.branch}::${c.domain_id}`, c);
    }
    return map;
  }, [dashboard.heatmap]);

  const exportCsv = () => {
    const headers = [
      'Code', 'System', 'TLB', 'Branch', 'Programme', 'Lifecycle', 'SoA Status',
      'Self-Attested %', 'Verified Effective %', 'SbD Maturity', 'Blindspot',
      'Unresolved Discrepancies', 'Critical CVEs', 'Stale Docs', 'Open POAMs',
    ];
    const rows = dashboard.systems.map((s) => [
      s.system.code,
      `"${s.system.name.replace(/"/g, '""')}"`,
      `"${s.system.tlb_name}"`,
      s.system.branch,
      `"${s.programme_name ?? 'Standalone'}"`,
      s.system.lifecycle_stage,
      s.metrics.soa_status,
      s.metrics.self_attested_pct,
      s.metrics.verified_effective_pct,
      s.metrics.overall_sbd_maturity,
      s.metrics.is_blindspot ? 'YES' : 'NO',
      s.metrics.unresolved_discrepancies,
      s.metrics.active_critical_cves,
      s.metrics.stale_docs_count,
      s.metrics.open_poams,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aegis-caat-portfolio-${dashboard.persona.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(dashboard, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aegis-caat-portfolio-${dashboard.persona.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Scatter plot geometry (aligned with canonical Blindspot rule X>=75%, Y>=4 CVEs)
  const plotW = 580;
  const plotH = 300;
  const padL = 46;
  const padR = 22;
  const padT = 20;
  const padB = 38;
  const innerW = plotW - padL - padR;
  const innerH = plotH - padT - padB;
  const xPos = (score: number) => padL + (Math.min(100, Math.max(0, score)) / 100) * innerW;
  const yPos = (cves: number) => padT + innerH - (Math.min(12, Math.max(0, cves)) / 12) * innerH;
  const x75 = xPos(75);
  const y4 = yPos(4);

  return (
    <div>
      {/* 1. GOV.UK Blue Executive Masthead */}
      <section className="govuk-masthead">
        <div className="max-w-[1440px] mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-3">
            <div className="font-mono text-xs uppercase tracking-wider text-white/85">
              Multi-Domain Integration (MDI) Analytics · {dashboard.persona.clearance_sphere}
            </div>
            <h1 className="text-3xl font-bold text-white leading-tight">
              SRO and Executive Assurance Posture Hub
            </h1>
            <p className="text-sm text-white/95 leading-relaxed">
              Viewing <strong>{dashboard.total_systems}</strong> authorised capability systems as{' '}
              <strong>{dashboard.persona.display_name}</strong>. Assessor-Verified Effective posture discounts
              unresolved CySOC/Tenable contradictions and expired or architecture-drift stale documents.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onOpenSroAdvisor(null, null)}
                className="govuk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <Bot className="w-4 h-4" />
                Interrogate portfolio with SRO AI
              </button>
              <button
                type="button"
                onClick={exportCsv}
                className="bg-white text-[#0b0c0c] hover:bg-[#f3f2f1] px-3 py-2 text-xs font-mono font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={exportJson}
                className="bg-white text-[#0b0c0c] hover:bg-[#f3f2f1] px-3 py-2 text-xs font-mono font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> JSON
              </button>
              <button
                type="button"
                onClick={onResetSeed}
                className="bg-[#003078] text-white hover:bg-[#0b0c0c] px-3 py-2 text-xs font-mono inline-flex items-center gap-1.5 border border-white/30"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset seed
              </button>
            </div>
          </div>

          {/* Right: Crisp White GOV.UK Dual Radial Gauges + 5-Domain Readiness Strip */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-white text-[#0b0c0c] border-t-4 border-[#0b0c0c] p-4 shadow-sm">
            <div className="sm:col-span-5 flex items-center justify-around gap-2">
              <RadialGauge
                value={dashboard.mean_verified_effective_pct}
                label="Verified posture"
                sublabel="EFFECTIVE"
                tone={
                  dashboard.total_unresolved_discrepancies > 0
                    ? 'amber'
                    : dashboard.mean_verified_effective_pct >= 80
                      ? 'green'
                      : 'red'
                }
              />
              <RadialGauge
                value={dashboard.mean_self_attested_pct}
                label="Self-attested"
                sublabel="CLAIMED"
                tone="blue"
              />
            </div>

            <div className="sm:col-span-7 space-y-2 border-t sm:border-t-0 sm:border-l border-[#b1b4b6] pt-3 sm:pt-0 sm:pl-4">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold text-[#505a5f]">
                <span>5-DOMAIN READINESS</span>
                <span className="text-[#00703c] tabular-nums">
                  {dashboard.assured_systems}/{dashboard.total_systems} ASSURED
                </span>
              </div>
              {dashboard.branch_readiness.map((br) => {
                const cfg = BRANCH_CONFIGS[br.branch];
                const barTone = br.locked
                  ? 'bg-[#b1b4b6]'
                  : br.discrepancies > 0
                    ? 'bg-[#d4351c]'
                    : (br.verified_pct ?? 0) >= 80
                      ? 'bg-[#00703c]'
                      : 'bg-[#f47738]';
                return (
                  <div key={br.branch} className="space-y-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0b0c0c]">{cfg.shortLabel}</span>
                      <span className="font-mono text-[11px] text-[#505a5f] tabular-nums">
                        {br.locked ? (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" /> Restricted
                          </span>
                        ) : br.verified_pct === null ? (
                          'No systems'
                        ) : (
                          <>
                            <span className="font-bold text-[#0b0c0c]">{br.verified_pct}%</span>
                            {br.discrepancies > 0 && (
                              <span className="text-[#d4351c] font-bold ml-1.5">· {br.discrepancies} Flag!</span>
                            )}
                          </>
                        )}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#f3f2f1] border border-[#b1b4b6]">
                      <div
                        className={`h-full transition-all duration-500 ${barTone}`}
                        style={{ width: `${br.locked || br.verified_pct === null ? 0 : br.verified_pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 py-6 space-y-6">
        {/* Dashboard-Local Filter & Search Bar (#f3f2f1 GOV.UK Filter Strip) */}
        <section className="bg-[#f3f2f1] border border-[#b1b4b6] p-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#0b0c0c]">
            <Filter className="w-3.5 h-3.5 text-[#1d70b8]" /> Filter portfolio:
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#505a5f] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={filters.q}
              onChange={(e) => onChangeFilters({ ...filters, q: e.target.value })}
              placeholder="Search capability name, code, or ID..."
              className="govuk-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <select
            aria-label="Filter by Top Level Budget"
            value={filters.tlb_code}
            onChange={(e) => onChangeFilters({ ...filters, tlb_code: e.target.value })}
            className="govuk-input text-xs px-2.5 py-1.5"
          >
            <option value="ALL">All Top Level Budgets (TLBs)</option>
            {tlbCatalog.map((t) => (
              <option key={t.tlb_code} value={t.tlb_code}>{t.tlb_name}</option>
            ))}
          </select>
          <select
            aria-label="Filter by Defence Branch"
            value={filters.branch}
            onChange={(e) => onChangeFilters({ ...filters, branch: e.target.value })}
            className="govuk-input text-xs px-2.5 py-1.5"
          >
            <option value="ALL">All Defence Branches</option>
            {BRANCH_ORDER.map((b) => (
              <option key={b} value={b}>{BRANCH_CONFIGS[b].label}</option>
            ))}
          </select>
          <select
            value={filters.programme_id}
            onChange={(e) => onChangeFilters({ ...filters, programme_id: e.target.value })}
            className="govuk-input text-xs px-2.5 py-1.5"
          >
            <option value="ALL">All Programmes</option>
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer px-3 py-1.5 bg-white border-2 border-[#d4351c] text-[#942514]">
            <input
              type="checkbox"
              checked={filters.blindspot_only}
              onChange={(e) => onChangeFilters({ ...filters, blindspot_only: e.target.checked })}
              className="w-4 h-4 accent-[#d4351c]"
            />
            Blindspots only
          </label>
        </section>

        {/* 2. 4-Column GOV.UK Precision KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#b1b4b6] border-t-4 border-t-[#00703c] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-[#505a5f]">
              <span>Authorised systems</span>
              <ShieldCheck className="w-4 h-4 text-[#00703c]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-[#0b0c0c]">
                {dashboard.total_systems}
              </span>
              <span className="text-xs font-bold text-[#00703c]">
                {dashboard.assured_systems} Assured / Active SoA
              </span>
            </div>
            <div className="h-2 mt-3 bg-[#f3f2f1] border border-[#b1b4b6]">
              <div
                className="h-full bg-[#00703c]"
                style={{
                  width: `${dashboard.total_systems ? Math.round((dashboard.assured_systems / dashboard.total_systems) * 100) : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="bg-white border border-[#b1b4b6] border-t-4 border-t-[#1d70b8] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-[#505a5f]">
              <span>Verified posture &amp; SbD</span>
              <span className="govuk-tag govuk-tag--blue">JSP 440</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-[#0b0c0c]">
                {dashboard.mean_verified_effective_pct}%
              </span>
              <span className="text-xs font-mono text-[#505a5f]">
                Claimed {dashboard.mean_self_attested_pct}% · {dashboard.mean_sbd_maturity}/5.0
              </span>
            </div>
            <div className="h-2 mt-3 bg-[#f3f2f1] border border-[#b1b4b6]">
              <div className="h-full bg-[#1d70b8]" style={{ width: `${dashboard.mean_verified_effective_pct}%` }} />
            </div>
          </div>

          <div className="bg-white border border-[#b1b4b6] border-t-4 border-t-[#d4351c] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-[#505a5f]">
              <span>CySOC discrepancies</span>
              <AlertOctagon className="w-4 h-4 text-[#d4351c]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-[#d4351c]">
                {dashboard.total_unresolved_discrepancies}
              </span>
              <span className="text-xs font-bold text-[#942514]">
                {dashboard.blindspot_count} Blindspot · {dashboard.total_waived_discrepancies} Waived RBC
              </span>
            </div>
            <div className="h-2 mt-3 bg-[#f3f2f1] border border-[#b1b4b6]">
              <div
                className="h-full bg-[#d4351c]"
                style={{ width: `${Math.min(100, dashboard.total_unresolved_discrepancies * 20)}%` }}
              />
            </div>
          </div>

          <div className="bg-white border border-[#b1b4b6] border-t-4 border-t-[#f47738] p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-[#505a5f]">
              <span>Critical CVEs &amp; expiring</span>
              <FileWarning className="w-4 h-4 text-[#f47738]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-[#0b0c0c]">
                {dashboard.total_critical_cves}
              </span>
              <span className="text-xs font-mono text-[#505a5f]">
                CVEs · {dashboard.stale_or_expiring_items} Stale/30d · {dashboard.open_poams} POAMs
              </span>
            </div>
            <div className="h-2 mt-3 bg-[#f3f2f1] border border-[#b1b4b6]">
              <div
                className="h-full bg-[#f47738]"
                style={{ width: `${Math.min(100, dashboard.total_critical_cves * 5)}%` }}
              />
            </div>
          </div>
        </section>

        {/* 2b. SDD v1.2.0 — 3-Level TLB × JSP 440 Secure by Design Spider Diagram */}
        <TlbSbdSpiderSection
          overallSbd={dashboard.overall_sbd_principles}
          tlbSummaries={dashboard.tlb_sbd_summary}
          systems={dashboard.systems}
          onOpenWorkspace={(sid) => onOpenWorkspace(sid)}
          onOpenSroAdvisor={(sid, name) => onOpenSroAdvisor(sid, name)}
          onOpenSignOff={onOpenSignOff}
        />

        {/* 3. 5-Domain x 10-Control Discrepancy-Override Heatmap */}
        <section className="bg-white border border-[#b1b4b6] p-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#b1b4b6] pb-3">
            <div>
              <div className="text-xs font-bold uppercase text-[#505a5f]">
                5 Defence Domains × 10 Assurance Domains (108-Control Matrix)
              </div>
              <h2 className="text-xl font-bold text-[#0b0c0c]">
                Multi-domain control assurance heatmap (discrepancy-override RAG)
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="govuk-tag govuk-tag--green">&ge;85% Clean</span>
              <span className="govuk-tag govuk-tag--yellow">65–84% Attention</span>
              <span className="govuk-tag govuk-tag--red">&lt;65% or CySOC Flag Override</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-separate border-spacing-1">
              <thead>
                <tr className="font-mono text-[11px] font-bold text-[#0b0c0c] bg-[#f3f2f1]">
                  <th className="text-left py-2 px-2.5 w-40">DEFENCE DOMAIN</th>
                  {domains.map((d) => (
                    <th key={d.id} className="text-center py-2 px-1" title={d.name}>{d.code}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {BRANCH_ORDER.map((br) => {
                  const brMeta = dashboard.branch_readiness.find((b) => b.branch === br);
                  const cfg = BRANCH_CONFIGS[br];
                  return (
                    <tr key={br}>
                      <td className="py-1.5 px-2.5 bg-[#f3f2f1] border border-[#b1b4b6]">
                        <div className="flex items-center gap-2">
                          <span className={cfg.accentText}>
                            <BranchInsignia branch={br} className="w-4 h-4" />
                          </span>
                          <div>
                            <div className="font-bold text-[#0b0c0c] leading-tight">{cfg.shortLabel}</div>
                            <div className="font-mono text-[10px] text-[#505a5f]">
                              {brMeta?.locked ? 'Restricted' : `${brMeta?.system_count ?? 0} sys`}
                            </div>
                          </div>
                        </div>
                      </td>
                      {domains.map((dom) => {
                        const cell = heatmapLookup.get(`${br}::${dom.id}`);
                        const val = cell?.verified_pct;
                        const discs = cell?.discrepancies ?? 0;
                        let cls = 'bg-[#f3f2f1] text-[#505a5f] border-[#b1b4b6] cursor-not-allowed';
                        if (val !== null && val !== undefined) {
                          if (discs > 0) {
                            cls = 'bg-[#f6d7d2] border-[#d4351c] text-[#942514] hover:bg-[#efc3bc] cursor-pointer';
                          } else if (val >= 85) {
                            cls = 'bg-[#cce2d8] border-[#00703c] text-[#005a30] hover:bg-[#b5d6c7] cursor-pointer';
                          } else if (val >= 65) {
                            cls = 'bg-[#fff7bf] border-[#f47738] text-[#594d00] hover:bg-[#ffef8a] cursor-pointer';
                          } else {
                            cls = 'bg-[#f6d7d2] border-[#d4351c] text-[#942514] hover:bg-[#efc3bc] cursor-pointer';
                          }
                        }
                        return (
                          <td key={dom.id} className="p-0">
                            <button
                              type="button"
                              disabled={val === null || val === undefined}
                              onClick={() => {
                                if (!cell || cell.systems.length === 0) return;
                                if (cell.systems.length === 1) {
                                  onOpenWorkspace(cell.systems[0].system_id, dom.id);
                                } else {
                                  setPickerCell(cell);
                                }
                              }}
                              className={`w-full h-11 border font-mono text-xs tabular-nums flex flex-col items-center justify-center transition-colors ${cls}`}
                            >
                              {val === null || val === undefined ? (
                                <span>—</span>
                              ) : (
                                <>
                                  <span className="font-bold leading-none">{val}%</span>
                                  {discs > 0 && (
                                    <span className="text-[9px] font-bold mt-0.5 uppercase">{discs} Flag</span>
                                  )}
                                </>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pickerCell && (
            <div className="govuk-inset govuk-inset--blue flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#0b0c0c]">
                <strong className="font-mono mr-2">{pickerCell.branch} · {pickerCell.domain_code}</strong>
                Choose a system to inspect this assurance domain:
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {pickerCell.systems.map((s) => (
                  <button
                    key={s.system_id}
                    type="button"
                    onClick={() => {
                      onOpenWorkspace(s.system_id, pickerCell.domain_id);
                      setPickerCell(null);
                    }}
                    className="govuk-btn-secondary px-2.5 py-1 text-xs font-mono"
                  >
                    {s.system_name} ({s.verified_pct}%{s.discrepancies > 0 ? ` · ${s.discrepancies}!` : ''})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPickerCell(null)}
                  className="text-xs font-bold text-[#1d70b8] underline px-2"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 4. 4-Quadrant Blindspot Scatter Matrix + Selected System Telemetry Dossier */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#b1b4b6] p-5 space-y-3">
            <div className="border-b border-[#b1b4b6] pb-2.5">
              <div className="text-xs font-bold uppercase text-[#942514]">
                Self-attestation vs objective telemetry risk
              </div>
              <h2 className="text-xl font-bold text-[#0b0c0c]">
                4-quadrant blindspot scatter matrix
              </h2>
            </div>

            <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-auto bg-white border-2 border-[#0b0c0c]">
              <rect x={padL} y={padT} width={x75 - padL} height={y4 - padT} fill="#fff7bf" opacity="0.5" />
              <rect
                x={x75}
                y={padT}
                width={plotW - padR - x75}
                height={y4 - padT}
                fill="#f6d7d2"
                opacity="0.7"
                stroke="#d4351c"
                strokeDasharray="4 3"
                strokeWidth="1.5"
              />
              <rect x={padL} y={y4} width={x75 - padL} height={plotH - padB - y4} fill="#f3f2f1" opacity="0.7" />
              <rect x={x75} y={y4} width={plotW - padR - x75} height={plotH - padB - y4} fill="#cce2d8" opacity="0.55" />

              <text x={padL + 8} y={padT + 14} fontSize="9.5" fontWeight="700" fill="#594d00" fontFamily="IBM Plex Mono">
                REMEDIATION BACKLOG
              </text>
              <text x={plotW - padR - 6} y={padT + 14} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#942514" fontFamily="IBM Plex Mono">
                BLINDSPOT ZONE (&ge;75%, &ge;4 CVEs)
              </text>
              <text x={padL + 8} y={plotH - padB - 8} fontSize="9.5" fontWeight="600" fill="#505a5f" fontFamily="IBM Plex Mono">
                INITIAL SCOPING
              </text>
              <text x={plotW - padR - 6} y={plotH - padB - 8} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#005a30" fontFamily="IBM Plex Mono">
                TARGET ASSURED ZONE
              </text>

              <line x1={padL} y1={plotH - padB} x2={plotW - padR} y2={plotH - padB} stroke="#0b0c0c" strokeWidth="1.5" />
              <line x1={padL} y1={padT} x2={padL} y2={plotH - padB} stroke="#0b0c0c" strokeWidth="1.5" />
              {[0, 25, 50, 75, 100].map((v) => (
                <g key={v}>
                  <line x1={xPos(v)} y1={plotH - padB} x2={xPos(v)} y2={plotH - padB + 4} stroke="#0b0c0c" />
                  <text x={xPos(v)} y={plotH - padB + 16} textAnchor="middle" fontSize="9.5" fill="#0b0c0c" fontFamily="IBM Plex Mono">
                    {v}%
                  </text>
                </g>
              ))}
              {[0, 3, 6, 9, 12].map((v) => (
                <g key={v}>
                  <line x1={padL - 4} y1={yPos(v)} x2={padL} y2={yPos(v)} stroke="#0b0c0c" />
                  <text x={padL - 8} y={yPos(v) + 3} textAnchor="end" fontSize="9.5" fill="#0b0c0c" fontFamily="IBM Plex Mono">
                    {v}
                  </text>
                </g>
              ))}
              <text x={padL + innerW / 2} y={plotH - 6} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0b0c0c" fontFamily="IBM Plex Mono">
                Self-Attested Assurance Score (%)
              </text>
              <text
                x={13}
                y={padT + innerH / 2}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fill="#0b0c0c"
                fontFamily="IBM Plex Mono"
                transform={`rotate(-90 13 ${padT + innerH / 2})`}
              >
                Active Critical CVEs
              </text>

              {dashboard.systems.map((item, idx) => {
                const cx = xPos(item.metrics.self_attested_pct);
                const cy = yPos(item.metrics.active_critical_cves);
                const isSel = selectedItem?.system.id === item.system.id;
                const fill = item.metrics.is_blindspot
                  ? '#d4351c'
                  : item.metrics.active_critical_cves >= 3
                    ? '#f47738'
                    : '#00703c';
                const labelX = cx > plotW - 140 ? cx - 10 : cx + 10;
                const anchor = cx > plotW - 140 ? 'end' : 'start';
                const labelY = cy + (idx % 2 === 0 ? -10 : 15);
                return (
                  <g
                    key={item.system.id}
                    onClick={() => setSelectedSystemId(item.system.id)}
                    className="cursor-pointer"
                  >
                    {isSel && (
                      <>
                        <line x1={cx} y1={cy} x2={cx} y2={plotH - padB} stroke="#0b0c0c" strokeDasharray="3 3" opacity="0.6" />
                        <line x1={padL} y1={cy} x2={cx} y2={cy} stroke="#0b0c0c" strokeDasharray="3 3" opacity="0.6" />
                        <circle cx={cx} cy={cy} r={12} fill="none" stroke="#0b0c0c" strokeWidth="2" />
                      </>
                    )}
                    {item.metrics.is_blindspot && (
                      <circle cx={cx} cy={cy} r={16} fill="none" stroke="#d4351c" strokeDasharray="3 2" strokeWidth="1.5" />
                    )}
                    <circle cx={cx} cy={cy} r={6} fill={fill} stroke="#ffffff" strokeWidth="1.5" />
                    <text
                      x={labelX}
                      y={labelY}
                      textAnchor={anchor}
                      fontSize="9.5"
                      fontWeight="700"
                      fill="#0b0c0c"
                      fontFamily="IBM Plex Mono"
                      paintOrder="stroke"
                      stroke="#ffffff"
                      strokeWidth="3"
                    >
                      {item.system.id.replace('SYS-', '')}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] font-bold text-[#505a5f] mr-1">SELECT SYSTEM:</span>
              {dashboard.systems.map((item) => (
                <button
                  key={item.system.id}
                  type="button"
                  onClick={() => setSelectedSystemId(item.system.id)}
                  className={`px-2.5 py-1 text-xs font-mono border transition-colors ${
                    selectedItem?.system.id === item.system.id
                      ? 'bg-[#0b0c0c] text-white border-[#0b0c0c] font-bold'
                      : 'bg-[#f3f2f1] text-[#0b0c0c] border-[#b1b4b6] hover:bg-[#dbdad9]'
                  }`}
                >
                  {item.system.id}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Selected System Telemetry Dossier */}
          <div className="lg:col-span-5 bg-white border border-[#b1b4b6] p-5 flex flex-col justify-between gap-4">
            {selectedItem ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2 border-b border-[#b1b4b6] pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 bg-[#f3f2f1] border border-[#b1b4b6] ${BRANCH_CONFIGS[selectedItem.system.branch].accentText}`}>
                        <BranchInsignia branch={selectedItem.system.branch} className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-mono text-[11px] text-[#505a5f]">
                          {selectedItem.system.code} · {selectedItem.system.tlb_name} · {selectedItem.system.lifecycle_stage}
                        </div>
                        <h3 className="font-bold text-lg text-[#0b0c0c] leading-tight">
                          {selectedItem.system.name}
                        </h3>
                      </div>
                    </div>
                    {selectedItem.metrics.is_blindspot ? (
                      <span className="govuk-tag govuk-tag--red shrink-0">Blindspot alert</span>
                    ) : (
                      <span className="govuk-tag govuk-tag--green shrink-0">SoA: {selectedItem.metrics.soa_status}</span>
                    )}
                  </div>

                  <p className="text-sm text-[#0b0c0c] leading-relaxed">{selectedItem.system.description}</p>

                  <div className="grid grid-cols-4 gap-2 font-mono text-center tabular-nums">
                    <div className="p-2 bg-[#f3f2f1] border border-[#b1b4b6]">
                      <div className="text-[10px] text-[#505a5f]">CLAIMED</div>
                      <div className="text-base font-bold text-[#1d70b8]">{selectedItem.metrics.self_attested_pct}%</div>
                    </div>
                    <div className="p-2 bg-[#f3f2f1] border border-[#b1b4b6]">
                      <div className="text-[10px] text-[#505a5f]">VERIFIED</div>
                      <div className="text-base font-bold text-[#00703c]">{selectedItem.metrics.verified_effective_pct}%</div>
                    </div>
                    <div className="p-2 bg-[#f3f2f1] border border-[#b1b4b6]">
                      <div className="text-[10px] text-[#505a5f]">CVEs</div>
                      <div className="text-base font-bold text-[#0b0c0c]">{selectedItem.metrics.active_critical_cves}</div>
                    </div>
                    <div className="p-2 bg-[#f3f2f1] border border-[#b1b4b6]">
                      <div className="text-[10px] text-[#505a5f]">STALE DOCS</div>
                      <div className={`text-base font-bold ${selectedItem.metrics.stale_docs_count > 0 ? 'text-[#d4351c]' : 'text-[#00703c]'}`}>
                        {selectedItem.metrics.stale_docs_count}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="font-mono text-[11px] font-bold uppercase text-[#505a5f]">
                      Live CySOC &amp; Tenable telemetry signals ({selectedAlerts.length})
                    </div>
                    {selectedAlerts.length === 0 ? (
                      <div className="govuk-inset govuk-inset--green text-xs text-[#005a30] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        Zero live telemetry contradictions against attested controls.
                      </div>
                    ) : (
                      selectedAlerts.map((a) => (
                        <div
                          key={a.id}
                          className={`govuk-inset text-xs ${
                            a.status === 'WAIVED_BY_RBC' ? 'govuk-inset--yellow' : 'govuk-inset--red'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                            <span className="font-bold text-[#0b0c0c]">{a.control_id} · {a.source}</span>
                            <span className={`govuk-tag ${a.status === 'WAIVED_BY_RBC' ? 'govuk-tag--yellow' : 'govuk-tag--red'}`}>
                              {a.status}
                            </span>
                          </div>
                          <div className="font-bold text-[#0b0c0c] mt-1">{a.finding_title}</div>
                          <div className="font-mono text-[11px] text-[#505a5f] mt-1">
                            Observed: {a.observed_value} (Expected: {a.expected_value})
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#b1b4b6]">
                  <button
                    type="button"
                    onClick={() => onOpenSroAdvisor(selectedItem.system.id, selectedItem.system.name)}
                    className="govuk-btn-primary col-span-2 py-2 text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <Bot className="w-4 h-4" />
                    Interrogate {selectedItem.system.name} in SRO AI
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSignOff(selectedItem)}
                    className="govuk-btn-blue py-2 text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <Award className="w-3.5 h-3.5" />
                    SRO SoA / RBC
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenWorkspace(selectedItem.system.id)}
                    className="govuk-btn-secondary py-2 text-xs"
                  >
                    Open workspace
                  </button>
                </div>
              </>
            ) : (
              <div className="text-sm text-[#505a5f]">No systems match the current filters.</div>
            )}
          </div>
        </section>

        {/* 5. 90-Day SoA/RBC/Document Expiry Timeline + 6-Month Velocity Chart */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#b1b4b6] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#b1b4b6] pb-2.5">
              <div>
                <div className="text-xs font-bold uppercase text-[#505a5f] flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-[#1d70b8]" />
                  Dual staleness and governance expiry radar
                </div>
                <h2 className="text-lg font-bold text-[#0b0c0c]">
                  SoA, Risk Balance Case and document freshness timeline
                </h2>
              </div>
              <span className="govuk-tag govuk-tag--grey">{dashboard.expiry_timeline.length} tracked</span>
            </div>

            <div className="divide-y divide-[#b1b4b6] max-h-[260px] overflow-y-auto pr-1">
              {dashboard.expiry_timeline.map((t) => {
                const tagCls =
                  t.status === 'EXPIRED'
                    ? 'govuk-tag--red'
                    : t.status === 'ARCH_DRIFT_STALE'
                      ? 'govuk-tag--purple'
                      : t.status === 'CRITICAL_30D'
                        ? 'govuk-tag--yellow'
                        : 'govuk-tag--blue';
                return (
                  <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="govuk-tag govuk-tag--grey">{t.item_type}</span>
                        <span className="text-xs font-bold text-[#0b0c0c] truncate">{t.title}</span>
                      </div>
                      <div className="text-xs text-[#505a5f] mt-0.5 truncate">
                        {t.system_name} · Due {t.due_at.slice(0, 10)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className={`govuk-tag tabular-nums ${tagCls}`}>
                        {t.status === 'ARCH_DRIFT_STALE'
                          ? 'Arch drift stale'
                          : t.days_remaining < 0
                            ? `Expired ${Math.abs(t.days_remaining)}d`
                            : `${t.days_remaining}d left`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenWorkspace(t.system_id)}
                        className="text-xs font-bold text-[#1d70b8] underline hover:text-[#003078]"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#b1b4b6] p-5 space-y-3">
            <div className="border-b border-[#b1b4b6] pb-2.5">
              <div className="text-xs font-bold uppercase text-[#00703c] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                Assurance loop acceleration
              </div>
              <h2 className="text-lg font-bold text-[#0b0c0c]">
                6-month verified posture and cycle-time trend
              </h2>
            </div>

            <div className="grid grid-cols-6 gap-2 items-end h-40 pt-4 px-3 bg-[#f3f2f1] border border-[#b1b4b6]">
              {dashboard.velocity_trend.map((pt) => (
                <div key={pt.month} className="flex flex-col items-center h-full justify-end gap-1">
                  <div className="font-mono text-[10px] font-bold text-[#942514] tabular-nums">{pt.mean_days_to_assure}d</div>
                  <div className="w-full flex items-end justify-center gap-1 flex-1">
                    <div
                      className="w-3.5 bg-[#1d70b8]/45"
                      style={{ height: `${pt.self_attested_pct}%` }}
                      title={`Self-Attested: ${pt.self_attested_pct}%`}
                    />
                    <div
                      className="w-3.5 bg-[#00703c]"
                      style={{ height: `${pt.verified_pct}%` }}
                      title={`Verified Effective: ${pt.verified_pct}%`}
                    />
                  </div>
                  <div className="font-mono text-[10px] font-bold text-[#505a5f] pb-1">{pt.month.slice(5)}</div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-xs font-mono text-[#0b0c0c]">
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#00703c]" /> Verified %</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-[#1d70b8]/55" /> Claimed %</span>
              <span className="font-bold text-[#00703c]">86d → 21d Mean Cycle</span>
            </div>
          </div>
        </section>

        {/* 6. GOV.UK Operational Bottleneck Register Table */}
        <section className="bg-white border border-[#b1b4b6]">
          <div className="px-5 py-4 border-b border-[#b1b4b6] bg-[#f3f2f1]">
            <div className="text-xs font-bold uppercase text-[#505a5f]">
              Risk-sorted multi-system portfolio register
            </div>
            <h2 className="text-lg font-bold text-[#0b0c0c]">
              Operational bottleneck and blindspot register
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f3f2f1] border-b-2 border-[#0b0c0c] text-[#0b0c0c] font-bold text-left">
                <tr>
                  <th className="px-4 py-3">System and programme</th>
                  <th className="px-3 py-3">TLB / Branch</th>
                  <th className="px-3 py-3">SoA status</th>
                  <th className="px-3 py-3 text-right">Claimed / Verified</th>
                  <th className="px-3 py-3 text-right">SbD</th>
                  <th className="px-3 py-3 text-right">Discrep.</th>
                  <th className="px-3 py-3 text-right">CVEs</th>
                  <th className="px-3 py-3 text-right">Stale docs</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#b1b4b6]">
                {dashboard.systems.map((item) => (
                  <tr key={item.system.id} className="hover:bg-[#f3f2f1]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#0b0c0c]">{item.system.name}</span>
                        {item.metrics.is_blindspot && (
                          <span className="govuk-tag govuk-tag--red">
                            <AlertTriangle className="w-2.5 h-2.5" /> Blindspot
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#505a5f] mt-0.5">
                        {item.system.code} · {item.programme_name ?? 'Standalone'} · SRO: {item.sro_name}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-bold text-[#0b0c0c] leading-tight">{item.system.tlb_name}</div>
                      <div className="font-mono text-[11px] text-[#505a5f]">{item.system.branch}</div>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`govuk-tag ${
                          item.metrics.soa_status === 'VALID'
                            ? 'govuk-tag--green'
                            : item.metrics.soa_status === 'RISK_ACCEPTED'
                              ? 'govuk-tag--yellow'
                              : 'govuk-tag--red'
                        }`}
                      >
                        {item.metrics.soa_status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      <span className="text-[#505a5f]">{item.metrics.self_attested_pct}%</span>
                      <span className="mx-1 text-[#b1b4b6]">/</span>
                      <span className="font-bold text-[#0b0c0c]">{item.metrics.verified_effective_pct}%</span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.metrics.overall_sbd_maturity}/5</td>
                    <td className={`px-3 py-3 text-right font-mono font-bold tabular-nums ${item.metrics.unresolved_discrepancies > 0 ? 'text-[#d4351c]' : 'text-[#00703c]'}`}>
                      {item.metrics.unresolved_discrepancies}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.metrics.active_critical_cves}</td>
                    <td className={`px-3 py-3 text-right font-mono tabular-nums ${item.metrics.stale_docs_count > 0 ? 'text-[#d4351c] font-bold' : 'text-[#505a5f]'}`}>
                      {item.metrics.stale_docs_count}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3 text-xs font-bold">
                        <button type="button" onClick={() => onOpenWorkspace(item.system.id)} className="text-[#1d70b8] underline hover:text-[#003078]">
                          Assess
                        </button>
                        <button type="button" onClick={() => onOpenAssessor(item.system.id)} className="text-[#1d70b8] underline hover:text-[#003078]">
                          Audit
                        </button>
                        <button type="button" onClick={() => onOpenSignOff(item)} className="text-[#00703c] underline hover:text-[#005a30]">
                          SoA/RBC
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 7. Active Risk Balance Cases (POAMs) + Immutable Hash-Chained Audit Ledger */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#b1b4b6]">
            <div className="px-5 py-3.5 border-b border-[#b1b4b6] bg-[#f3f2f1] flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0b0c0c]">
                Active Risk Balance Cases (RBC) and PoA&amp;M register
              </h2>
              <span className="govuk-tag govuk-tag--grey">{dashboard.poam_cases.length} cases</span>
            </div>
            <div className="divide-y divide-[#b1b4b6]">
              {dashboard.poam_cases.map((p) => (
                <div key={p.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 max-w-xl">
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span className="font-bold text-[#1d70b8]">{p.id}</span>
                      <span className="text-[#505a5f]">{p.system_id} · {p.control_id}</span>
                      <span className={`govuk-tag ${p.status === 'APPROVED_TIMEBOUND' ? 'govuk-tag--green' : 'govuk-tag--yellow'}`}>
                        {p.status}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#0b0c0c]">{p.title}</div>
                    <div className="text-xs text-[#505a5f]">{p.rationale}</div>
                    {p.compensating_controls && (
                      <div className="text-xs text-[#005a30] font-medium">
                        Compensating controls: {p.compensating_controls}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="font-mono text-xs text-[#505a5f]">Due {p.due_at.slice(0, 10)}</span>
                    {canSroSign && p.status !== 'APPROVED_TIMEBOUND' && p.status !== 'MITIGATED' && (
                      <button
                        type="button"
                        disabled={approvingId === p.id}
                        onClick={async () => {
                          setApprovingId(p.id);
                          try {
                            await onApproveRbc(p.id);
                          } finally {
                            setApprovingId(null);
                          }
                        }}
                        className="govuk-btn-primary px-3 py-1.5 text-xs disabled:opacity-40"
                      >
                        {approvingId === p.id ? 'Signing...' : 'SRO approve time-bound RBC'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#b1b4b6]">
            <div className="px-5 py-3.5 border-b border-[#b1b4b6] bg-[#f3f2f1] flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0b0c0c]">
                Immutable hash-chained audit ledger
              </h2>
              <span className="govuk-tag govuk-tag--green">SHA-256 + Ed25519</span>
            </div>
            <div className="divide-y divide-[#b1b4b6] max-h-[300px] overflow-y-auto">
              {dashboard.audit_trail.slice(0, 10).map((a) => (
                <div key={a.id} className="p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold text-[#1d70b8]">{a.action_type}</span>
                    <span className="text-[#505a5f]">{a.timestamp_utc.slice(0, 16).replace('T', ' ')}Z</span>
                  </div>
                  <div className="text-[#0b0c0c]">{a.rationale}</div>
                  <div className="font-mono text-[10px] text-[#505a5f] truncate">
                    {a.actor_name} ({a.actor_role}) · {a.entry_hash.slice(0, 22)}…
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
