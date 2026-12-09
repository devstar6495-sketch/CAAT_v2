import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bot,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
} from 'lucide-react';
import type {
  SbdPrincipleScore,
  SystemWithMetrics,
  TlbCode,
  TlbSbdSummary,
} from '../types/aegis';

interface RadarSeries {
  id: string;
  label: string;
  color: string;
  values: number[];
  discrepancies?: number[];
  dashed?: boolean;
  fillOpacity?: number;
  strokeWidth?: number;
}

const AXIS_SHORT_TITLES: Record<number, string> = {
  1: 'Define context',
  2: 'Plan activities',
  3: 'Continuous risk',
  4: 'Security controls',
  5: 'Supply chain',
  6: 'Assure & test',
  7: 'Through-life',
};

const PROJECT_COLORS = ['#1d70b8', '#00703c', '#d4351c', '#4c2c92', '#f47738', '#0b0c0c'];

function polarPoint(cx: number, cy: number, radius: number, axisIndex: number, totalAxes: number) {
  const angle = -Math.PI / 2 + (2 * Math.PI * axisIndex) / totalAxes;
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

function polygonPoints(cx: number, cy: number, maxR: number, values: number[], maxVal = 5) {
  return values
    .map((v, i) => {
      const clamped = Math.min(maxVal, Math.max(0, v));
      const pt = polarPoint(cx, cy, (clamped / maxVal) * maxR, i, values.length);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');
}

function MiniSpiderSvg({
  values,
  color,
  size = 64,
}: {
  values: number[];
  color: string;
  size?: number;
}) {
  const c = size / 2;
  const maxR = size * 0.42;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" aria-hidden="true">
      {[2, 4, 5].map((lv) => (
        <polygon
          key={lv}
          points={polygonPoints(c, c, maxR, Array(7).fill(lv))}
          fill="none"
          stroke={lv === 4 ? '#00703c' : '#b1b4b6'}
          strokeWidth={lv === 4 ? 0.9 : 0.6}
          strokeDasharray={lv === 4 ? '2 2' : undefined}
        />
      ))}
      <polygon
        points={polygonPoints(c, c, maxR, values)}
        fill={color}
        fillOpacity={0.22}
        stroke={color}
        strokeWidth={1.8}
      />
    </svg>
  );
}

interface TlbSbdSpiderSectionProps {
  overallSbd: SbdPrincipleScore[];
  tlbSummaries: TlbSbdSummary[];
  systems: SystemWithMetrics[];
  onOpenWorkspace: (systemId: string) => void;
  onOpenSroAdvisor: (systemId: string | null, systemName: string | null) => void;
  onOpenSignOff: (item: SystemWithMetrics) => void;
}

export function TlbSbdSpiderSection({
  overallSbd,
  tlbSummaries,
  systems,
  onOpenWorkspace,
  onOpenSroAdvisor,
  onOpenSignOff,
}: TlbSbdSpiderSectionProps) {
  const [selectedTlbCode, setSelectedTlbCode] = useState<TlbCode | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [hiddenSeriesIds, setHiddenSeriesIds] = useState<Record<string, boolean>>({});

  // Keep drill-down selections valid whenever ABAC persona or filters change
  useEffect(() => {
    if (selectedTlbCode && !tlbSummaries.some((t) => t.tlb_code === selectedTlbCode)) {
      setSelectedTlbCode(null);
      setSelectedProjectId(null);
    } else if (selectedProjectId && !systems.some((s) => s.system.id === selectedProjectId)) {
      setSelectedProjectId(null);
    }
  }, [tlbSummaries, systems, selectedTlbCode, selectedProjectId]);

  const activeTlb = useMemo(
    () => tlbSummaries.find((t) => t.tlb_code === selectedTlbCode) ?? null,
    [tlbSummaries, selectedTlbCode]
  );

  const tlbProjects = useMemo(() => {
    if (!activeTlb) return [];
    return systems.filter((s) => s.system.tlb_code === activeTlb.tlb_code);
  }, [activeTlb, systems]);

  const activeProject = useMemo(
    () => systems.find((s) => s.system.id === selectedProjectId) ?? null,
    [systems, selectedProjectId]
  );

  const drillLevel: 'OVERALL' | 'TLB' | 'PROJECT' = activeProject
    ? 'PROJECT'
    : activeTlb
      ? 'TLB'
      : 'OVERALL';

  const toggleSeries = (id: string) =>
    setHiddenSeriesIds((prev) => ({ ...prev, [id]: !prev[id] }));

  // Build visible radar series for the current drill level
  const radarSeries: RadarSeries[] = useMemo(() => {
    if (drillLevel === 'PROJECT' && activeProject) {
      const parentTlb = tlbSummaries.find((t) => t.tlb_code === activeProject.system.tlb_code);
      const list: RadarSeries[] = [];
      if (parentTlb) {
        list.push({
          id: `ref-${parentTlb.tlb_code}`,
          label: `${parentTlb.tlb_name} mean`,
          color: '#505a5f',
          values: parentTlb.sbd_principles.map((p) => p.maturity),
          dashed: true,
          fillOpacity: 0.06,
          strokeWidth: 1.8,
        });
      }
      list.push({
        id: activeProject.system.id,
        label: `${activeProject.system.name} (${activeProject.system.code})`,
        color: activeProject.metrics.is_blindspot ? '#d4351c' : '#1d70b8',
        values: activeProject.metrics.sbd_principles.map((p) => p.maturity),
        discrepancies: activeProject.metrics.sbd_principles.map((p) => p.discrepancy_count),
        fillOpacity: 0.24,
        strokeWidth: 2.8,
      });
      return list;
    }

    if (drillLevel === 'TLB' && activeTlb) {
      const list: RadarSeries[] = [
        {
          id: `tlb-mean-${activeTlb.tlb_code}`,
          label: `${activeTlb.tlb_name} mean`,
          color: '#0b0c0c',
          values: activeTlb.sbd_principles.map((p) => p.maturity),
          dashed: true,
          fillOpacity: 0.08,
          strokeWidth: 2.2,
        },
      ];
      tlbProjects.forEach((proj, idx) => {
        list.push({
          id: proj.system.id,
          label: proj.system.name,
          color: proj.metrics.is_blindspot
            ? '#d4351c'
            : PROJECT_COLORS[idx % PROJECT_COLORS.length],
          values: proj.metrics.sbd_principles.map((p) => p.maturity),
          discrepancies: proj.metrics.sbd_principles.map((p) => p.discrepancy_count),
          fillOpacity: 0.14,
          strokeWidth: 2.2,
        });
      });
      return list;
    }

    // Level 1: Whole-Defence Overall Picture + all authorised TLBs
    const list: RadarSeries[] = [
      {
        id: 'defence-overall',
        label: 'Defence overall mean',
        color: '#0b0c0c',
        values: overallSbd.map((p) => p.maturity),
        dashed: true,
        fillOpacity: 0.08,
        strokeWidth: 2.4,
      },
    ];
    for (const t of tlbSummaries) {
      list.push({
        id: t.tlb_code,
        label: t.tlb_name,
        color: t.color,
        values: t.sbd_principles.map((p) => p.maturity),
        discrepancies: t.sbd_principles.map((p) => p.discrepancy_count),
        fillOpacity: 0.12,
        strokeWidth: 2.2,
      });
    }
    return list;
  }, [drillLevel, activeProject, activeTlb, tlbProjects, tlbSummaries, overallSbd]);

  const activeAxes: SbdPrincipleScore[] =
    drillLevel === 'PROJECT' && activeProject
      ? activeProject.metrics.sbd_principles
      : drillLevel === 'TLB' && activeTlb
        ? activeTlb.sbd_principles
        : overallSbd;

  const svgW = 540;
  const svgH = 420;
  const cx = 270;
  const cy = 212;
  const maxR = 148;

  return (
    <section className="bg-white border border-[#b1b4b6] p-5 space-y-4">
      {/* Header + Breadcrumb Drill-Down */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#b1b4b6] pb-3.5">
        <div className="space-y-1.5">
          <div className="text-xs font-bold uppercase text-[#1d70b8] flex items-center gap-1.5">
            <Compass className="w-4 h-4" />
            SDD v1.2.0 · Top Level Budget (TLB) vs. JSP 440 Secure by Design (SbD-P1 to SbD-P7)
          </div>
          <h2 className="text-xl font-bold text-[#0b0c0c]">
            {drillLevel === 'OVERALL' && 'Whole-Defence TLB Secure by Design Spider Diagram'}
            {drillLevel === 'TLB' && activeTlb && `${activeTlb.tlb_name} — TLB Secure by Design Profile`}
            {drillLevel === 'PROJECT' && activeProject && `${activeProject.system.name} — Individual SbD Spider Diagram`}
          </h2>

          {/* GOV.UK Breadcrumb Trail */}
          <nav aria-label="Spider diagram drill-down breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectedTlbCode(null);
                setSelectedProjectId(null);
              }}
              className={
                drillLevel === 'OVERALL'
                  ? 'font-bold text-[#0b0c0c]'
                  : 'text-[#1d70b8] underline hover:text-[#003078] font-medium'
              }
            >
              Defence overall ({tlbSummaries.length} TLBs)
            </button>
            {activeTlb && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[#505a5f]" />
                <button
                  type="button"
                  onClick={() => setSelectedProjectId(null)}
                  className={
                    drillLevel === 'TLB'
                      ? 'font-bold text-[#0b0c0c]'
                      : 'text-[#1d70b8] underline hover:text-[#003078] font-medium'
                  }
                >
                  {activeTlb.tlb_name} ({tlbProjects.length} projects)
                </button>
              </>
            )}
            {activeProject && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[#505a5f]" />
                <span className="font-bold text-[#0b0c0c]">
                  {activeProject.system.name} ({activeProject.system.code})
                </span>
              </>
            )}
          </nav>
        </div>

        {/* Direct Quick-Jump Selectors for SROs & Command Leaders */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Drill down into Top Level Budget (TLB)"
            value={selectedTlbCode ?? ''}
            onChange={(e) => {
              const val = (e.target.value || null) as TlbCode | null;
              setSelectedTlbCode(val);
              setSelectedProjectId(null);
            }}
            className="govuk-input text-xs px-2.5 py-1.5"
          >
            <option value="">All TLBs (Overall Picture)</option>
            {tlbSummaries.map((t) => (
              <option key={t.tlb_code} value={t.tlb_code}>
                {t.tlb_name} ({t.system_count} sys · {t.mean_sbd_maturity}/5)
              </option>
            ))}
          </select>

          <select
            aria-label="Drill down into individual project spider diagram"
            value={selectedProjectId ?? ''}
            onChange={(e) => {
              const sid = e.target.value || null;
              setSelectedProjectId(sid);
              if (sid) {
                const sys = systems.find((s) => s.system.id === sid);
                if (sys) setSelectedTlbCode(sys.system.tlb_code);
              }
            }}
            className="govuk-input text-xs px-2.5 py-1.5 max-w-[240px]"
          >
            <option value="">Select individual project...</option>
            {(activeTlb ? tlbProjects : systems).map((s) => (
              <option key={s.system.id} value={s.system.id}>
                {s.system.name} ({s.metrics.overall_sbd_maturity}/5)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 12-Col Split: Left 7 Cols Spider Chart + Legend · Right 5 Cols Drill-Down Cards / Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="border-2 border-[#0b0c0c] bg-white p-2">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto"
              role="img"
              aria-label="7-axis JSP 440 Secure by Design Spider Diagram"
            >
              {/* Concentric 1..5 Maturity Heptagons */}
              {[1, 2, 3, 4, 5].map((lv) => (
                <polygon
                  key={lv}
                  points={polygonPoints(cx, cy, maxR, Array(7).fill(lv))}
                  fill={lv === 5 ? '#f3f2f1' : 'none'}
                  fillOpacity={lv === 5 ? 0.45 : 0}
                  stroke={lv === 4 ? '#00703c' : '#b1b4b6'}
                  strokeWidth={lv === 4 ? 1.8 : 0.9}
                  strokeDasharray={lv === 4 ? '5 3' : undefined}
                />
              ))}

              {/* Radial Spokes */}
              {Array.from({ length: 7 }).map((_, i) => {
                const end = polarPoint(cx, cy, maxR, i, 7);
                return (
                  <line
                    key={i}
                    x1={cx}
                    y1={cy}
                    x2={end.x}
                    y2={end.y}
                    stroke="#b1b4b6"
                    strokeWidth="0.9"
                  />
                );
              })}

              {/* Numeric Scale Ticks along vertical top spoke */}
              {[1, 2, 3, 4, 5].map((lv) => {
                const pt = polarPoint(cx, cy, (lv / 5) * maxR, 0, 7);
                return (
                  <text
                    key={lv}
                    x={pt.x + 6}
                    y={pt.y + 3}
                    fontSize="9.5"
                    fontWeight={lv === 4 ? '700' : '500'}
                    fill={lv === 4 ? '#005a30' : '#505a5f'}
                    fontFamily="IBM Plex Mono"
                  >
                    {lv}.0{lv === 4 ? ' Target' : ''}
                  </text>
                );
              })}

              {/* Plotted Data Series Polygons */}
              {radarSeries.map((s) => {
                if (hiddenSeriesIds[s.id]) return null;
                return (
                  <g key={s.id}>
                    <polygon
                      points={polygonPoints(cx, cy, maxR, s.values)}
                      fill={s.color}
                      fillOpacity={s.fillOpacity ?? 0.14}
                      stroke={s.color}
                      strokeWidth={s.strokeWidth ?? 2.2}
                      strokeDasharray={s.dashed ? '6 3' : undefined}
                      strokeLinejoin="round"
                    />
                    {s.values.map((v, idx) => {
                      const pt = polarPoint(cx, cy, (Math.min(5, Math.max(0, v)) / 5) * maxR, idx, 7);
                      const hasDisc = (s.discrepancies?.[idx] ?? 0) > 0;
                      return (
                        <g key={idx}>
                          {hasDisc && (
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={8}
                              fill="none"
                              stroke="#d4351c"
                              strokeWidth="1.6"
                              strokeDasharray="2 2"
                            />
                          )}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={s.dashed ? 3 : 4}
                            fill={hasDisc ? '#d4351c' : s.color}
                            stroke="#ffffff"
                            strokeWidth="1.2"
                          >
                            <title>{`${s.label} · SbD-P${idx + 1}: ${v}/5.0`}</title>
                          </circle>
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* 7 Outer Axis Labels with Current Focus Maturity Readout */}
              {activeAxes.map((ax, i) => {
                const lbl = polarPoint(cx, cy, maxR + 28, i, 7);
                const anchor =
                  Math.abs(lbl.x - cx) < 18 ? 'middle' : lbl.x > cx ? 'start' : 'end';
                const dy = lbl.y < cy - maxR + 10 ? -4 : lbl.y > cy + maxR - 10 ? 10 : 2;
                return (
                  <g key={ax.id}>
                    <text
                      x={lbl.x}
                      y={lbl.y + dy}
                      textAnchor={anchor}
                      fontSize="10.5"
                      fontWeight="700"
                      fill="#0b0c0c"
                      fontFamily="IBM Plex Mono"
                    >
                      {ax.code} ({ax.maturity.toFixed(1)})
                    </text>
                    <text
                      x={lbl.x}
                      y={lbl.y + dy + 13}
                      textAnchor={anchor}
                      fontSize="9.5"
                      fill={ax.discrepancy_count > 0 ? '#942514' : '#505a5f'}
                      fontWeight={ax.discrepancy_count > 0 ? '700' : '500'}
                      fontFamily="DM Sans, Arial, sans-serif"
                    >
                      {AXIS_SHORT_TITLES[ax.id]}
                      {ax.discrepancy_count > 0 ? ` · ${ax.discrepancy_count}!` : ''}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive Toggleable Series Legend */}
          <div className="p-3 bg-[#f3f2f1] border border-[#b1b4b6] flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#005a30] mr-2">
              <span className="w-4 h-0.5 border-t-2 border-dashed border-[#00703c]" />
              Target 4.0/5.0
            </span>
            {radarSeries.map((s) => {
              const hidden = Boolean(hiddenSeriesIds[s.id]);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSeries(s.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border transition-colors ${
                    hidden
                      ? 'bg-[#eeefef] text-[#505a5f] border-[#b1b4b6] line-through opacity-65'
                      : 'bg-white text-[#0b0c0c] border-[#0b0c0c] font-bold'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate max-w-[180px]">{s.label}</span>
                  {hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT 5 COLS: Contextual Drill-Down Cards & Principle Breakdown */}
        <div className="lg:col-span-5 space-y-3">
          {/* LEVEL 1: Clickable TLB Command Area Cards */}
          {drillLevel === 'OVERALL' && (
            <>
              <div className="text-xs font-bold uppercase text-[#505a5f] border-b border-[#b1b4b6] pb-1.5">
                Drill down by Top Level Budget (TLB) — Click any Command Area
              </div>
              <div className="space-y-2.5">
                {tlbSummaries.map((tlb) => (
                  <button
                    key={tlb.tlb_code}
                    type="button"
                    onClick={() => setSelectedTlbCode(tlb.tlb_code)}
                    className="w-full text-left p-3.5 border border-[#b1b4b6] hover:border-[#1d70b8] hover:bg-[#f4f8fb] bg-white flex items-center justify-between gap-3 transition-colors"
                    style={{ borderLeftWidth: 6, borderLeftColor: tlb.color }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MiniSpiderSvg
                        values={tlb.sbd_principles.map((p) => p.maturity)}
                        color={tlb.color}
                        size={58}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#0b0c0c] truncate">{tlb.tlb_name}</div>
                        <div className="font-mono text-[11px] text-[#505a5f] mt-0.5 tabular-nums">
                          {tlb.system_count} {tlb.system_count === 1 ? 'project' : 'projects'} · Verified{' '}
                          <strong className="text-[#0b0c0c]">{tlb.mean_verified_pct}%</strong> · SbD{' '}
                          <strong className="text-[#0b0c0c]">{tlb.mean_sbd_maturity}/5</strong>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          <span className="govuk-tag govuk-tag--green">
                            {tlb.assured_count}/{tlb.system_count} Assured
                          </span>
                          {tlb.blindspot_count > 0 && (
                            <span className="govuk-tag govuk-tag--red">
                              {tlb.blindspot_count} Blindspot
                            </span>
                          )}
                          {tlb.unresolved_discrepancies > 0 && (
                            <span className="govuk-tag govuk-tag--yellow">
                              {tlb.unresolved_discrepancies} CySOC Flag
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#1d70b8] shrink-0" />
                  </button>
                ))}
              </div>
            </>
          )}

          {/* LEVEL 2: Individual Projects inside the Selected TLB (with Mini-Spiders!) */}
          {drillLevel === 'TLB' && activeTlb && (
            <>
              <div className="flex items-center justify-between border-b border-[#b1b4b6] pb-1.5">
                <span className="text-xs font-bold uppercase text-[#505a5f]">
                  Projects in {activeTlb.tlb_name} ({tlbProjects.length}) — Click to view individual spider
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTlbCode(null)}
                  className="text-xs font-bold text-[#1d70b8] underline"
                >
                  Back to all TLBs
                </button>
              </div>
              <div className="space-y-2.5">
                {tlbProjects.map((proj, idx) => {
                  const col = proj.metrics.is_blindspot
                    ? '#d4351c'
                    : PROJECT_COLORS[idx % PROJECT_COLORS.length];
                  return (
                    <button
                      key={proj.system.id}
                      type="button"
                      onClick={() => setSelectedProjectId(proj.system.id)}
                      className="w-full text-left p-3.5 border border-[#b1b4b6] hover:border-[#1d70b8] hover:bg-[#f4f8fb] bg-white flex items-center justify-between gap-3 transition-colors"
                      style={{ borderLeftWidth: 6, borderLeftColor: col }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MiniSpiderSvg
                          values={proj.metrics.sbd_principles.map((p) => p.maturity)}
                          color={col}
                          size={62}
                        />
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] text-[#505a5f]">
                            {proj.system.code} · SRO: {proj.sro_name}
                          </div>
                          <div className="font-bold text-sm text-[#0b0c0c] truncate">{proj.system.name}</div>
                          <div className="font-mono text-[11px] text-[#505a5f] mt-0.5 tabular-nums">
                            SbD <strong className="text-[#0b0c0c]">{proj.metrics.overall_sbd_maturity}/5</strong> · Verified{' '}
                            <strong className="text-[#0b0c0c]">{proj.metrics.verified_effective_pct}%</strong>
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {proj.metrics.is_blindspot ? (
                              <span className="govuk-tag govuk-tag--red">
                                <AlertTriangle className="w-2.5 h-2.5" /> Blindspot
                              </span>
                            ) : (
                              <span className="govuk-tag govuk-tag--green">SoA: {proj.metrics.soa_status}</span>
                            )}
                            {proj.metrics.unresolved_discrepancies > 0 && (
                              <span className="govuk-tag govuk-tag--yellow">
                                {proj.metrics.unresolved_discrepancies} Flag
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#1d70b8] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* LEVEL 3: Individual Project 7-Principle SbD Breakdown & Actions */}
          {drillLevel === 'PROJECT' && activeProject && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#b1b4b6] pb-1.5">
                <span className="text-xs font-bold uppercase text-[#505a5f]">
                  7 JSP 440 SbD Principles · {activeProject.system.code}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedProjectId(null)}
                  className="text-xs font-bold text-[#1d70b8] underline"
                >
                  Back to {activeProject.system.tlb_name}
                </button>
              </div>

              <div className="border border-[#b1b4b6] divide-y divide-[#b1b4b6] text-xs">
                {activeProject.metrics.sbd_principles.map((p) => {
                  const tagCls =
                    p.rag === 'GREEN'
                      ? 'govuk-tag--green'
                      : p.rag === 'AMBER'
                        ? 'govuk-tag--yellow'
                        : 'govuk-tag--red';
                  return (
                    <div key={p.id} className="p-2.5 flex items-center justify-between gap-2 bg-white">
                      <div className="min-w-0">
                        <div className="font-bold text-[#0b0c0c] truncate">
                          <span className="font-mono text-[#1d70b8] mr-1.5">{p.code}</span>
                          {p.title}
                        </div>
                        <div className="font-mono text-[10px] text-[#505a5f]">
                          Verified {p.controls_verified}/{p.controls_applicable} controls
                          {p.controls_inherited > 0 ? ` (${p.controls_inherited} inherited)` : ''}
                          {p.discrepancy_count > 0 ? ` · ${p.discrepancy_count} CySOC contradiction!` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono">
                        <span className="font-bold text-[#0b0c0c] tabular-nums">{p.maturity.toFixed(1)}/5</span>
                        <span className={`govuk-tag ${tagCls}`}>{p.rag}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenSroAdvisor(activeProject.system.id, activeProject.system.name)}
                  className="govuk-btn-primary col-span-2 py-2 text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Bot className="w-3.5 h-3.5" />
                  Ask SRO AI how to lift {activeProject.system.name} to 4.0 SbD
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSignOff(activeProject)}
                  className="govuk-btn-blue py-2 text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Award className="w-3.5 h-3.5" />
                  SRO SoA / RBC
                </button>
                <button
                  type="button"
                  onClick={() => onOpenWorkspace(activeProject.system.id)}
                  className="govuk-btn-secondary py-2 text-xs"
                >
                  Open workspace
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
