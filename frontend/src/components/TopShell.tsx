import {
  Bot,
  FileCode2,
  Moon,
  Shield,
  ShieldAlert,
  Sun,
  UserCheck,
} from 'lucide-react';
import type { UserPersona } from '../types/aegis';

export type ActiveTab = 'front-door' | 'dashboard' | 'workspace' | 'assessor';

interface TopShellProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  users: UserPersona[];
  activePersona: UserPersona;
  onChangePersona: (personaId: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSroAdvisor: () => void;
  onOpenOscal: () => void;
  pendingAssessorCount: number;
  myActionCount: number;
  gcpLocation: string;
  vertexModel: string;
}

export function TopShell({
  activeTab,
  onSelectTab,
  users,
  activePersona,
  onChangePersona,
  isDark,
  onToggleTheme,
  onOpenSroAdvisor,
  onOpenOscal,
  pendingAssessorCount,
  myActionCount,
  gcpLocation,
  vertexModel,
}: TopShellProps) {
  const navItems: Array<{ id: ActiveTab; label: string; badge?: number }> = [
    { id: 'front-door', label: 'Front Door' },
    { id: 'dashboard', label: 'Executive Portfolio' },
    { id: 'workspace', label: 'Facilitator Workspace', badge: myActionCount > 0 ? myActionCount : undefined },
    { id: 'assessor', label: 'Assessor Workbench', badge: pendingAssessorCount > 0 ? pendingAssessorCount : undefined },
  ];

  return (
    <header className="sticky top-0 z-30">
      {/* Persistent UK MOD Classification & Handling Strip */}
      <div
        role="banner"
        className="bg-slate-950 border-b border-amber-500/30 text-amber-300 px-4 py-1.5 text-[11px] font-mono tracking-wider flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-semibold">OFFICIAL-SENSITIVE // UK EYES ONLY</span>
          <span className="hidden md:inline text-slate-400">
            · ABAC COMPARTMENTED · NEVER ENTER SECRET / TOP SECRET MATERIAL
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-slate-400">
          <span className="hidden sm:inline">GCP {gcpLocation} (London)</span>
          <span className="text-emerald-400">ADK · {vertexModel}</span>
        </div>
      </div>

      {/* Aegis 3-Zone Sticky Enterprise Header */}
      <nav className="bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 h-14 flex items-center justify-between gap-3">
          {/* Left: Bold Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('front-door')}
            className="flex items-center gap-2.5 text-left group shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <div className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-slate-50 leading-none">
                Aegis CAAT
              </div>
              <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                UK DEFENCE SbD HUB
              </div>
            </div>
          </button>

          {/* Center: Minimal Horizontal Navigation */}
          <div className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`text-sm font-medium transition-colors flex items-center gap-1.5 py-1 ${
                    active
                      ? 'text-slate-950 dark:text-white underline underline-offset-8 decoration-2 decoration-amber-500'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Live Persona Switcher + OSCAL + SRO AI Advisor + Theme */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1">
              <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <select
                aria-label="Switch active RBAC/ABAC persona"
                value={activePersona.id}
                onChange={(e) => onChangePersona(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none max-w-[175px] truncate cursor-pointer"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id} className="bg-white dark:bg-slate-900">
                    {u.display_name} ({u.role})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenOscal}
              title="Inspect strict NIST OSCAL 1.1.2 cross-domain package"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>OSCAL</span>
            </button>

            <button
              type="button"
              onClick={onOpenSroAdvisor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors shrink-0"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>SRO AI</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle light and dark theme"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto px-4 pb-2 border-t border-slate-200/60 dark:border-slate-800/60 pt-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                activeTab === item.id
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>
    </header>
  );
}
