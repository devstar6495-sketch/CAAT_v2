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
  BranchId,
  HeatmapCell,
  PortfolioDashboardPayload,
  Programme,
  SystemWithMetrics,
} from '../types/aegis';
import { BranchInsignia } from './BranchInsignia';

interface ExecutiveDashboardProps {
  dashboard: PortfolioDashboardPayload;
  programmes: Programme[];
  domains: AssuranceDomainDef[];
  filters: {
    branch: string;
    programme_id: string;
    blindspot_only: boolean;
    q: string;
  };
  onChangeFilters: (next: {
    branch: string;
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
  tone: 'emerald' | 'amber' | 'rose' | 'sky';
}) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  const dash = circ - (Math.min(100, Math.max(0, value)) / 100) * circ;
  const stroke =
    tone === 'emerald'
      ? '#10b981'
      : tone === 'amber'
        ? '#f59e0b'
        : tone === 'rose'
          ? '#f43f5e'
          : '#38bdf8';

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-24 h-24">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="8" />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={stroke}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dash}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
          <span className="text-lg font-bold text-white tabular-nums">{value}%</span>
          <span className="text-[9px] uppercase tracking-wider text-slate-400">{sublabel}</span>
        </div>
      </div>
      <div className="text-[11px] font-mono text-slate-300 mt-1 text-center">{label}</div>
    </div>
  );
}

export function ExecutiveDashboard({
  dashboard,
  programmes,
  domains,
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

  // Export CSV / JSON scoped strictly to active RBAC + local filters
  const exportCsv = () => {
    const headers = [
      'Code',
      'System',
      'Branch',
      'Programme',
      'Lifecycle',
      'SoA Status',
      'Self-Attested %',
      'Verified Effective %',
      'SbD Maturity',
      'Blindspot',
      'Unresolved Discrepancies',
      'Critical CVEs',
      'Stale Docs',
      'Open POAMs',
    ];
    const rows = dashboard.systems.map((s) => [
      s.system.code,
      `"${s.system.name.replace(/"/g, '""')}"`,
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

  // Scatter plot geometry (aligned cleanly with canonical Blindspot rule X>=75%, Y>=4 CVEs)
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
    <div className="max-w-[1440px] mx-auto px-4 py-6 space-y-6">
      {/* 1. Sovereign Command Posture Hero */}
      <section className="cmd-grid-bg rounded-xl border border-slate-800 p-6 text-white">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-widest text-amber-400">
              MULTI-DOMAIN INTEGRATION (MDI) EXECUTIVE ANALYTICS · {dashboard.persona.clearance_sphere}
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              SRO &amp; Executive Assurance Posture Hub
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Viewing <strong className="text-white">{dashboard.total_systems}</strong> authorised capability systems as{' '}
              <strong className="text-white">{dashboard.persona.display_name}</strong>. Assessor-Verified Effective posture
              automatically discounts unresolved CySOC/Tenable contradictions and expired or architecture-drift stale documents.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenSroAdvisor(null, null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors"
              >
                <Bot className="w-4 h-4" />
                Interrogate Portfolio with SRO AI
              </button>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={exportJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                <Download className="w-3.5 h-3.5" /> JSON
              </button>
              <button
                type="button"
                onClick={onResetSeed}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Seed
              </button>
            </div>
          </div>

          {/* Right: Dual Radial Gauges + 5-Branch Horizontal Readiness Strip */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-slate-950/75 border border-slate-800 rounded-xl p-4">
            <div className="sm:col-span-5 flex items-center justify-around gap-2">
              <RadialGauge
                value={dashboard.mean_verified_effective_pct}
                label="Verified Posture"
                sublabel="EFFECTIVE"
                tone={
                  dashboard.total_unresolved_discrepancies > 0
                    ? 'amber'
                    : dashboard.mean_verified_effective_pct >= 80
                      ? 'emerald'
                      : 'rose'
                }
              />
              <RadialGauge
                value={dashboard.mean_self_attested_pct}
                label="Self-Attested"
                sublabel="CLAIMED"
                tone="sky"
              />
            </div>

            <div className="sm:col-span-7 space-y-2 border-t sm:border-t-0 sm:border-l border-slate-800 pt-3 sm:pt-0 sm:pl-4">
              <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>5-DOMAIN READINESS (DISCREPANCY OVERRIDE)</span>
                <span className="text-emerald-400 tabular-nums">
                  {dashboard.assured_systems}/{dashboard.total_systems} ASSURED
                </span>
              </div>
              {dashboard.branch_readiness.map((br) => {
                const cfg = BRANCH_CONFIGS[br.branch];
                const barTone = br.locked
                  ? 'bg-slate-700'
                  : br.discrepancies > 0
                    ? 'bg-rose-500'
                    : (br.verified_pct ?? 0) >= 80
                      ? 'bg-emerald-500'
                      : 'bg-amber-400';
                return (
                  <div key={br.branch} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-200 font-medium">{cfg.shortLabel}</span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {br.locked ? (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Lock className="w-2.5 h-2.5" /> Restricted
                          </span>
                        ) : br.verified_pct === null ? (
                          'No systems'
                        ) : (
                          <>
                            <span className="text-white">{br.verified_pct}%</span>
                            {br.discrepancies > 0 && (
                              <span className="text-rose-400 ml-1.5">· {br.discrepancies} Flag!</span>
                            )}
                          </>
                        )}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barTone}`}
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

      {/* Dashboard-Local Filter & Search Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500">
          <Filter className="w-3.5 h-3.5" /> SLICE PORTFOLIO:
        </div>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={filters.q}
            onChange={(e) => onChangeFilters({ ...filters, q: e.target.value })}
            placeholder="Search capability name, code, or ID..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          value={filters.branch}
          onChange={(e) => onChangeFilters({ ...filters, branch: e.target.value })}
          className="rounded-lg text-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5"
        >
          <option value="ALL">All Defence Branches</option>
          {BRANCH_ORDER.map((b) => (
            <option key={b} value={b}>
              {BRANCH_CONFIGS[b].label}
            </option>
          ))}
        </select>
        <select
          value={filters.programme_id}
          onChange={(e) => onChangeFilters({ ...filters, programme_id: e.target.value })}
          className="rounded-lg text-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5"
        >
          <option value="ALL">All Programmes</option>
          {programmes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer px-2.5 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/5 text-rose-700 dark:text-rose-300">
          <input
            type="checkbox"
            checked={filters.blindspot_only}
            onChange={(e) => onChangeFilters({ ...filters, blindspot_only: e.target.checked })}
          />
          Blindspots Only
        </label>
      </section>

      {/* 2. 4-Column Precision Instrumentation KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span>AUTHORISED CAPABILITIES</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {dashboard.total_systems}
            </span>
            <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
              {dashboard.assured_systems} Assured / Active SoA
            </span>
          </div>
          <div className="h-1.5 mt-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500"
              style={{
                width: `${dashboard.total_systems ? Math.round((dashboard.assured_systems / dashboard.total_systems) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span>VERIFIED POSTURE &amp; SbD MATURITY</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">JSP 440</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {dashboard.mean_verified_effective_pct}%
            </span>
            <span className="text-xs font-mono text-slate-500">
              Claimed {dashboard.mean_self_attested_pct}% · {dashboard.mean_sbd_maturity}/5.0
            </span>
          </div>
          <div className="h-1.5 mt-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-sky-500" style={{ width: `${dashboard.mean_verified_effective_pct}%` }} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span>CySOC DISCREPANCIES &amp; BLINDSPOTS</span>
            <AlertOctagon className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
              {dashboard.total_unresolved_discrepancies}
            </span>
            <span className="text-xs font-mono text-rose-600 dark:text-rose-300">
              {dashboard.blindspot_count} Blindspot · {dashboard.total_waived_discrepancies} Waived RBC
            </span>
          </div>
          <div className="h-1.5 mt-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-rose-500"
              style={{ width: `${Math.min(100, dashboard.total_unresolved_discrepancies * 20)}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span>CRITICAL CVEs &amp; EXPIRING ITEMS</span>
            <FileWarning className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {dashboard.total_critical_cves} CVEs
            </span>
            <span className="text-xs font-mono text-slate-500">
              {dashboard.stale_or_expiring_items} Stale/30d · {dashboard.open_poams} POAMs
            </span>
          </div>
          <div className="h-1.5 mt-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${Math.min(100, dashboard.total_critical_cves * 5)}%` }}
            />
          </div>
        </div>
      </section>

      {/* 3. 5-Domain x 10-Control Discrepancy-Override Heatmap */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              5 DEFENCE DOMAINS × 10 ASSURANCE DOMAINS (108-CONTROL MATRIX)
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Multi-Domain Control Assurance Heatmap (Discrepancy-Override RAG)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-emerald-500" /> &ge;85% Clean</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-amber-400" /> 65–84% Attention</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-rose-500" /> &lt;65% or CySOC Flag Override</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-separate border-spacing-1">
            <thead>
              <tr className="font-mono text-[10px] text-slate-500">
                <th className="text-left py-1.5 px-2 w-40">DEFENCE DOMAIN</th>
                {domains.map((d) => (
                  <th key={d.id} className="text-center py-1.5 px-1" title={d.name}>
                    {d.code}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BRANCH_ORDER.map((br) => {
                const brMeta = dashboard.branch_readiness.find((b) => b.branch === br);
                const cfg = BRANCH_CONFIGS[br];
                return (
                  <tr key={br}>
                    <td className="py-1.5 px-2 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className={cfg.accentText}>
                          <BranchInsignia branch={br} className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">{cfg.shortLabel}</div>
                          <div className="font-mono text-[10px] text-slate-500">
                            {brMeta?.locked ? 'Restricted' : `${brMeta?.system_count ?? 0} sys`}
                          </div>
                        </div>
                      </div>
                    </td>
                    {domains.map((dom) => {
                      const cell = heatmapLookup.get(`${br}::${dom.id}`);
                      const val = cell?.verified_pct;
                      const discs = cell?.discrepancies ?? 0;
                      let cls =
                        'bg-slate-100 dark:bg-slate-950/40 text-slate-400 border-slate-200 dark:border-slate-800 cursor-not-allowed';
                      if (val !== null && val !== undefined) {
                        if (discs > 0) {
                          cls =
                            'bg-rose-500/15 border-rose-500/50 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25 cursor-pointer';
                        } else if (val >= 85) {
                          cls =
                            'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25 cursor-pointer';
                        } else if (val >= 65) {
                          cls =
                            'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 cursor-pointer';
                        } else {
                          cls =
                            'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25 cursor-pointer';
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
                            className={`w-full h-11 rounded border font-mono text-[11px] tabular-nums flex flex-col items-center justify-center transition-colors ${cls}`}
                          >
                            {val === null || val === undefined ? (
                              <span>—</span>
                            ) : (
                              <>
                                <span className="font-bold leading-none">{val}%</span>
                                {discs > 0 && (
                                  <span className="text-[9px] font-semibold mt-0.5">{discs} Flag</span>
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

        {/* Multi-system cell picker popover (fixes uk-defence-cyber single-system silent jump) */}
        {pickerCell && (
          <div className="p-3.5 rounded-lg bg-slate-950 border border-amber-500/40 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              <span className="font-mono text-amber-400 mr-2">
                {pickerCell.branch} · {pickerCell.domain_code}
              </span>
              Select a system to inspect this assurance domain:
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
                  className="px-2.5 py-1 rounded-md text-xs font-mono bg-slate-800 hover:bg-slate-700 border border-slate-700"
                >
                  {s.system_name} ({s.verified_pct}%{s.discrepancies > 0 ? ` · ${s.discrepancies}!` : ''})
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPickerCell(null)}
                className="text-xs text-slate-400 hover:text-white px-2"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. 4-Quadrant Blindspot Scatter Matrix + Selected System Telemetry Dossier */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-rose-500">
              SELF-ATTESTATION VS OBJECTIVE TELEMETRY RISK
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              4-Quadrant Blindspot Scatter Matrix
            </h2>
          </div>

          <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-auto rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            {/* Quadrants divided at canonical X=75% and Y=4 CVEs */}
            <rect x={padL} y={padT} width={x75 - padL} height={y4 - padT} fill="rgba(245,158,11,0.08)" />
            <rect
              x={x75}
              y={padT}
              width={plotW - padR - x75}
              height={y4 - padT}
              fill="rgba(244,63,94,0.12)"
              stroke="#fb7185"
              strokeDasharray="4 3"
              strokeWidth="1"
            />
            <rect x={padL} y={y4} width={x75 - padL} height={plotH - padB - y4} fill="rgba(148,163,184,0.06)" />
            <rect x={x75} y={y4} width={plotW - padR - x75} height={plotH - padB - y4} fill="rgba(16,185,129,0.09)" />

            {/* Quadrant Labels */}
            <text x={padL + 8} y={padT + 14} fontSize="9.5" fill="#d97706" fontFamily="IBM Plex Mono">
              REMEDIATION BACKLOG
            </text>
            <text x={plotW - padR - 6} y={padT + 14} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#fb7185" fontFamily="IBM Plex Mono">
              BLINDSPOT ZONE (&ge;75%, &ge;4 CVEs)
            </text>
            <text x={padL + 8} y={plotH - padB - 8} fontSize="9.5" fill="#64748b" fontFamily="IBM Plex Mono">
              INITIAL SCOPING
            </text>
            <text x={plotW - padR - 6} y={plotH - padB - 8} textAnchor="end" fontSize="9.5" fontWeight="600" fill="#10b981" fontFamily="IBM Plex Mono">
              TARGET ASSURED ZONE
            </text>

            {/* Axes */}
            <line x1={padL} y1={plotH - padB} x2={plotW - padR} y2={plotH - padB} stroke="#475569" strokeWidth="1" />
            <line x1={padL} y1={padT} x2={padL} y2={plotH - padB} stroke="#475569" strokeWidth="1" />
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={xPos(v)} y1={plotH - padB} x2={xPos(v)} y2={plotH - padB + 4} stroke="#64748b" />
                <text x={xPos(v)} y={plotH - padB + 16} textAnchor="middle" fontSize="9" fill="#94a3b8" fontFamily="IBM Plex Mono">
                  {v}%
                </text>
              </g>
            ))}
            {[0, 3, 6, 9, 12].map((v) => (
              <g key={v}>
                <line x1={padL - 4} y1={yPos(v)} x2={padL} y2={yPos(v)} stroke="#64748b" />
                <text x={padL - 8} y={yPos(v) + 3} textAnchor="end" fontSize="9" fill="#94a3b8" fontFamily="IBM Plex Mono">
                  {v}
                </text>
              </g>
            ))}
            <text x={padL + innerW / 2} y={plotH - 6} textAnchor="middle" fontSize="9.5" fill="#94a3b8" fontFamily="IBM Plex Mono">
              Self-Attested Assurance Score (%)
            </text>
            <text
              x={13}
              y={padT + innerH / 2}
              textAnchor="middle"
              fontSize="9.5"
              fill="#94a3b8"
              fontFamily="IBM Plex Mono"
              transform={`rotate(-90 13 ${padT + innerH / 2})`}
            >
              Active Critical CVEs
            </text>

            {/* Data Points */}
            {dashboard.systems.map((item, idx) => {
              const cx = xPos(item.metrics.self_attested_pct);
              const cy = yPos(item.metrics.active_critical_cves);
              const isSel = selectedItem?.system.id === item.system.id;
              const fill = item.metrics.is_blindspot
                ? '#f43f5e'
                : item.metrics.active_critical_cves >= 3
                  ? '#f59e0b'
                  : '#10b981';
              // Stagger label positions slightly to avoid collisions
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
                      <line x1={cx} y1={cy} x2={cx} y2={plotH - padB} stroke={fill} strokeDasharray="3 3" opacity="0.55" />
                      <line x1={padL} y1={cy} x2={cx} y2={cy} stroke={fill} strokeDasharray="3 3" opacity="0.55" />
                      <circle cx={cx} cy={cy} r={12} fill="none" stroke={fill} strokeWidth="1.5" />
                    </>
                  )}
                  {item.metrics.is_blindspot && (
                    <circle cx={cx} cy={cy} r={16} fill="none" stroke="#fb7185" strokeDasharray="3 2" strokeWidth="1.2" />
                  )}
                  <circle cx={cx} cy={cy} r={6} fill={fill} stroke="#0f172a" strokeWidth="1.5" />
                  <text x={labelX} y={labelY} textAnchor={anchor} fontSize="9.5" fontWeight="600" fill="#cbd5e1" fontFamily="IBM Plex Mono">
                    {item.system.id.replace('SYS-', '')}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Keyboard-Accessible Quick Select System Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] text-slate-500 mr-1">SELECT POINT:</span>
            {dashboard.systems.map((item) => (
              <button
                key={item.system.id}
                type="button"
                onClick={() => setSelectedSystemId(item.system.id)}
                className={`px-2 py-1 rounded text-[11px] font-mono border transition-colors ${
                  selectedItem?.system.id === item.system.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 border-slate-900 dark:border-slate-100'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                }`}
              >
                {item.system.id}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Selected System Telemetry Dossier */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          {selectedItem ? (
            <>
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className={`p-2 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 ${BRANCH_CONFIGS[selectedItem.system.branch].accentText}`}>
                      <BranchInsignia branch={selectedItem.system.branch} className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {selectedItem.system.code} · {selectedItem.system.lifecycle_stage}
                      </div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white leading-tight">
                        {selectedItem.system.name}
                      </h3>
                    </div>
                  </div>
                  {selectedItem.metrics.is_blindspot ? (
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/40 shrink-0">
                      BLINDSPOT ALERT
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
                      SoA: {selectedItem.metrics.soa_status}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {selectedItem.system.description}
                </p>

                <div className="grid grid-cols-4 gap-2 font-mono text-center tabular-nums">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[9px] text-slate-500">CLAIMED</div>
                    <div className="text-sm font-bold text-sky-600 dark:text-sky-400">
                      {selectedItem.metrics.self_attested_pct}%
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[9px] text-slate-500">VERIFIED</div>
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      {selectedItem.metrics.verified_effective_pct}%
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[9px] text-slate-500">CVEs</div>
                    <div className="text-sm font-bold text-amber-600 dark:text-amber-400">
                      {selectedItem.metrics.active_critical_cves}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-[9px] text-slate-500">STALE DOCS</div>
                    <div className={`text-sm font-bold ${selectedItem.metrics.stale_docs_count > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                      {selectedItem.metrics.stale_docs_count}
                    </div>
                  </div>
                </div>

                {/* Active Telemetry Contradictions */}
                <div className="space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    LIVE CySOC &amp; TENABLE TELEMETRY SIGNALS ({selectedAlerts.length})
                  </div>
                  {selectedAlerts.length === 0 ? (
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      Zero live telemetry contradictions against attested controls.
                    </div>
                  ) : (
                    selectedAlerts.map((a) => (
                      <div
                        key={a.id}
                        className={`p-3 rounded-lg border text-xs ${
                          a.status === 'WAIVED_BY_RBC'
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200'
                            : 'bg-rose-500/10 border-rose-500/35 text-rose-800 dark:text-rose-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="font-bold">{a.control_id} · {a.source}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-950/20">{a.status}</span>
                        </div>
                        <div className="font-semibold mt-1">{a.finding_title}</div>
                        <div className="font-mono text-[11px] opacity-90 mt-1">
                          Observed: {a.observed_value} (Expected: {a.expected_value})
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onOpenSroAdvisor(selectedItem.system.id, selectedItem.system.name)}
                  className="col-span-2 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center justify-center gap-1.5"
                >
                  <Bot className="w-3.5 h-3.5" />
                  Interrogate {selectedItem.system.name} in SRO AI
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSignOff(selectedItem)}
                  className="py-2 rounded-lg text-xs font-semibold border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 inline-flex items-center justify-center gap-1.5"
                >
                  <Award className="w-3.5 h-3.5" />
                  SRO SoA / RBC
                </button>
                <button
                  type="button"
                  onClick={() => onOpenWorkspace(selectedItem.system.id)}
                  className="py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 hover:opacity-90"
                >
                  Open Workspace
                </button>
              </div>
            </>
          ) : (
            <div className="text-sm text-slate-500">No systems match the current filters.</div>
          )}
        </div>
      </section>

      {/* 5. 90-Day SoA/RBC/Document Expiry Timeline + 6-Month Posture Velocity Trend */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5" />
                DUAL STALENESS &amp; GOVERNANCE EXPIRY RADAR
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                SoA, Risk Balance Case &amp; Document Freshness Timeline
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500">{dashboard.expiry_timeline.length} tracked</span>
          </div>

          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
            {dashboard.expiry_timeline.map((t) => {
              const badgeCls =
                t.status === 'EXPIRED'
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40'
                  : t.status === 'ARCH_DRIFT_STALE'
                    ? 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/40'
                    : t.status === 'CRITICAL_30D'
                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40'
                      : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30';
              return (
                <div
                  key={t.id}
                  className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {t.item_type}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{t.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {t.system_name} · Due {t.due_at.slice(0, 10)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`font-mono text-[10px] px-2 py-0.5 rounded border tabular-nums ${badgeCls}`}>
                      {t.status === 'ARCH_DRIFT_STALE'
                        ? 'ARCH DRIFT STALE'
                        : t.days_remaining < 0
                          ? `EXPIRED ${Math.abs(t.days_remaining)}d`
                          : `${t.days_remaining}d left`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenWorkspace(t.system_id)}
                      className="text-[11px] font-mono text-amber-600 dark:text-amber-400 hover:underline"
                    >
                      Fix
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              ASSURANCE LOOP ACCELERATION
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              6-Month Verified Posture &amp; Cycle-Time Velocity
            </h2>
          </div>

          <div className="grid grid-cols-6 gap-2 items-end h-40 pt-4 px-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            {dashboard.velocity_trend.map((pt) => (
              <div key={pt.month} className="flex flex-col items-center h-full justify-end gap-1">
                <div className="font-mono text-[9px] text-amber-500 tabular-nums">{pt.mean_days_to_assure}d</div>
                <div className="w-full flex items-end justify-center gap-1 flex-1">
                  <div
                    className="w-3 bg-sky-500/40 rounded-t"
                    style={{ height: `${pt.self_attested_pct}%` }}
                    title={`Self-Attested: ${pt.self_attested_pct}%`}
                  />
                  <div
                    className="w-3 bg-emerald-500 rounded-t"
                    style={{ height: `${pt.verified_pct}%` }}
                    title={`Verified Effective: ${pt.verified_pct}%`}
                  />
                </div>
                <div className="font-mono text-[9px] text-slate-500 pb-1">{pt.month.slice(5)}</div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-emerald-500" /> Verified %</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-sky-500/50" /> Claimed %</span>
            <span className="text-amber-500">86d → 21d Mean Time-to-Assure</span>
          </div>
        </div>
      </section>

      {/* 6. Operational Bottleneck Register */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              RISK-SORTED MULTI-SYSTEM PORTFOLIO REGISTER
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Operational Bottleneck &amp; Blindspot Register
            </h2>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/70 font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="text-left px-4 py-2.5">System &amp; Programme</th>
                <th className="text-left px-3 py-2.5">Branch</th>
                <th className="text-left px-3 py-2.5">SoA Status</th>
                <th className="text-right px-3 py-2.5">Claimed / Verified</th>
                <th className="text-right px-3 py-2.5">SbD Mat</th>
                <th className="text-right px-3 py-2.5">Discrep.</th>
                <th className="text-right px-3 py-2.5">CVEs</th>
                <th className="text-right px-3 py-2.5">Stale Docs</th>
                <th className="text-right px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {dashboard.systems.map((item) => (
                <tr key={item.system.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{item.system.name}</span>
                      {item.metrics.is_blindspot && (
                        <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-500 border border-rose-500/30 inline-flex items-center gap-0.5">
                          <AlertTriangle className="w-2.5 h-2.5" /> BLINDSPOT
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500 mt-0.5">
                      {item.system.code} · {item.programme_name ?? 'Standalone'} · SRO: {item.sro_name}
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px]">{item.system.branch}</td>
                  <td className="px-3 py-3">
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                        item.metrics.soa_status === 'VALID'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          : item.metrics.soa_status === 'RISK_ACCEPTED'
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                      }`}
                    >
                      {item.metrics.soa_status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    <span className="text-slate-400">{item.metrics.self_attested_pct}%</span>
                    <span className="mx-1 text-slate-600">/</span>
                    <span className="font-bold text-slate-900 dark:text-white">{item.metrics.verified_effective_pct}%</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">{item.metrics.overall_sbd_maturity}/5</td>
                  <td className={`px-3 py-3 text-right font-mono font-bold tabular-nums ${item.metrics.unresolved_discrepancies > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                    {item.metrics.unresolved_discrepancies}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">{item.metrics.active_critical_cves}</td>
                  <td className={`px-3 py-3 text-right font-mono tabular-nums ${item.metrics.stale_docs_count > 0 ? 'text-rose-500 font-bold' : 'text-slate-400'}`}>
                    {item.metrics.stale_docs_count}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenWorkspace(item.system.id)}
                        className="px-2 py-1 rounded text-[11px] font-mono border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Assess
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenAssessor(item.system.id)}
                        className="px-2 py-1 rounded text-[11px] font-mono border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Audit
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSignOff(item)}
                        className="px-2 py-1 rounded text-[11px] font-mono bg-amber-400/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 hover:bg-amber-400/30"
                      >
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
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Active Risk Balance Cases (RBC) &amp; PoA&amp;M Register
            </h2>
            <span className="font-mono text-[10px] text-slate-500">{dashboard.poam_cases.length} cases</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {dashboard.poam_cases.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2 font-mono text-[10px]">
                    <span className="font-bold text-amber-600 dark:text-amber-400">{p.id}</span>
                    <span className="text-slate-500">{p.system_id} · {p.control_id}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{p.status}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{p.title}</div>
                  <div className="text-[11px] text-slate-500">{p.rationale}</div>
                  {p.compensating_controls && (
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Compensating Controls: {p.compensating_controls}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span className="font-mono text-[10px] text-slate-500">Due {p.due_at.slice(0, 10)}</span>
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
                      className="px-2.5 py-1 rounded text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
                    >
                      {approvingId === p.id ? 'Signing...' : 'SRO Approve Time-Bound RBC'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Immutable Hash-Chained Audit Ledger
            </h2>
            <span className="font-mono text-[10px] text-emerald-500">SHA-256 + Ed25519</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[300px] overflow-y-auto">
            {dashboard.audit_trail.slice(0, 10).map((a) => (
              <div key={a.id} className="p-3 text-xs space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="font-semibold text-amber-600 dark:text-amber-400">{a.action_type}</span>
                  <span className="text-slate-500">{a.timestamp_utc.slice(0, 16).replace('T', ' ')}Z</span>
                </div>
                <div className="text-slate-700 dark:text-slate-300">{a.rationale}</div>
                <div className="font-mono text-[10px] text-slate-500 truncate">
                  {a.actor_name} ({a.actor_role}) · {a.entry_hash.slice(0, 22)}…
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
