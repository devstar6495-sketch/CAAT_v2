import { Bot, FileCode2, ShieldAlert, UserCheck } from 'lucide-react';
import type { UserPersona } from '../types/aegis';

export type ActiveTab = 'front-door' | 'dashboard' | 'workspace' | 'assessor' | 'guidance';

interface TopShellProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  users: UserPersona[];
  activePersona: UserPersona;
  onChangePersona: (personaId: string) => void;
  onOpenSroAdvisor: () => void;
  onOpenOscal: () => void;
  pendingAssessorCount: number;
  myActionCount: number;
  gcpLocation: string;
  vertexModel: string;
}

function GovUkCrownSvg() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 36 30"
      className="w-8 h-7 fill-current shrink-0"
    >
      <path d="M18 3.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2.5c-2.6 0-4.7 1.7-5.5 4.2-.8-1.1-2.1-1.8-3.6-1.8-2.4 0-4.4 2-4.4 4.4 0 1.4.6 2.6 1.6 3.4L4.5 22h27l-1.6-5.8c1-.8 1.6-2 1.6-3.4 0-2.4-2-4.4-4.4-4.4-1.5 0-2.8.7-3.6 1.8-.8-2.5-2.9-4.2-5.5-4.2zm-12.5 18h25v3.5h-25V24z" />
    </svg>
  );
}

export function TopShell({
  activeTab,
  onSelectTab,
  users,
  activePersona,
  onChangePersona,
  onOpenSroAdvisor,
  onOpenOscal,
  pendingAssessorCount,
  myActionCount,
  gcpLocation,
  vertexModel,
}: TopShellProps) {
  const navItems: Array<{ id: ActiveTab; label: string; badge?: number }> = [
    { id: 'front-door', label: 'Front door' },
    { id: 'dashboard', label: 'Executive portfolio' },
    { id: 'workspace', label: 'Facilitator workspace', badge: myActionCount > 0 ? myActionCount : undefined },
    { id: 'assessor', label: 'Assessor workbench', badge: pendingAssessorCount > 0 ? pendingAssessorCount : undefined },
  ];

  return (
    <header className="sticky top-0 z-30">
      {/* 1. Official GOV.UK Black Crown Header with 10px GOV.UK Blue bottom rule */}
      <div className="bg-[#0b0c0c] text-white border-b-[10px] border-[#1d70b8]">
        <div className="max-w-[1440px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectTab('front-door')}
              className="flex items-center gap-2 text-white hover:underline underline-offset-4 decoration-2 text-left"
            >
              <GovUkCrownSvg />
              <span className="text-xl font-bold tracking-tight">GOV.UK</span>
            </button>
            <span className="hidden sm:inline-block h-6 w-px bg-white/30" aria-hidden="true" />
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              className="text-left group"
            >
              <div className="text-base font-bold text-white group-hover:underline underline-offset-4 leading-tight">
                Aegis CAAT
              </div>
              <div className="text-[11px] text-[#b1b4b6] leading-tight hidden sm:block">
                Ministry of Defence · Cyber Assurance &amp; Risk Hub
              </div>
            </button>
          </div>

          {/* Right: Live ABAC Persona Selector + OSCAL + SRO AI */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#ffffff] text-[#0b0c0c] border-2 border-[#ffffff] px-2 py-1">
              <UserCheck className="w-3.5 h-3.5 text-[#00703c] shrink-0" />
              <select
                aria-label="Switch active RBAC/ABAC persona"
                value={activePersona.id}
                onChange={(e) => onChangePersona(e.target.value)}
                className="bg-white text-xs font-bold text-[#0b0c0c] focus:outline-none max-w-[195px] truncate cursor-pointer"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.display_name} ({u.role})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenOscal}
              title="Inspect strict NIST OSCAL 1.1.2 cross-domain package"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-semibold bg-[#f3f2f1] text-[#0b0c0c] hover:bg-[#dbdad9]"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>OSCAL 1.1.2</span>
            </button>

            <button
              type="button"
              onClick={onOpenSroAdvisor}
              className="govuk-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs shrink-0"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Ask SRO AI</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. GOV.UK Service Navigation Bar (#f3f2f1 with 4px #1d70b8 active underline) */}
      <nav aria-label="Service navigation" className="bg-[#f3f2f1] border-b border-[#b1b4b6]">
        <div className="max-w-[1440px] mx-auto px-4 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-3 text-sm whitespace-nowrap border-b-4 transition-colors flex items-center gap-1.5 ${
                    active
                      ? 'border-[#1d70b8] font-bold text-[#0b0c0c]'
                      : 'border-transparent font-medium text-[#1d70b8] hover:text-[#003078] hover:border-[#b1b4b6]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="govuk-tag govuk-tag--red tabular-nums">{item.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="hidden xl:flex items-center gap-2 text-[11px] font-mono text-[#505a5f] shrink-0">
            <span>SDD v1.4.0</span>
            <span>·</span>
            <span>GCP {gcpLocation}</span>
            <span>·</span>
            <span className="text-[#00703c] font-semibold">ADK {vertexModel}</span>
          </div>
        </div>
      </nav>

      {/* 3. Official GOV.UK Phase & Classification Banner */}
      <div role="banner" className="bg-white border-b border-[#b1b4b6]">
        <div className="max-w-[1440px] mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0b0c0c]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="govuk-tag govuk-tag--solid-blue">BETA</span>
            <span className="govuk-tag govuk-tag--yellow inline-flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" />
              OFFICIAL-SENSITIVE // UK EYES ONLY
            </span>
            <span className="text-[#505a5f]">
              Internal UK MOD Secure by Design service (ABAC compartmented).{' '}
              <strong className="text-[#0b0c0c]">Never enter SECRET or TOP SECRET information.</strong>
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#505a5f] hidden md:inline">
            Signed in as {activePersona.display_name} · {activePersona.clearance_sphere}
          </span>
        </div>
      </div>
    </header>
  );
}
