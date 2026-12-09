import { useCallback, useEffect, useState } from 'react';
import { api, setApiPersona } from './services/api';
import type {
  AssessorQueueItem,
  BootstrapPayload,
  BranchId,
  PortfolioDashboardPayload,
  SystemDetailPayload,
  SystemWithMetrics,
} from './types/aegis';
import { AssessorWorkbench } from './components/AssessorWorkbench';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { FacilitatorWorkspace } from './components/FacilitatorWorkspace';
import { FrontDoorView } from './components/FrontDoorView';
import { OscalModal } from './components/OscalModal';
import { SmartTriageModal } from './components/SmartTriageModal';
import { SroAdvisorDrawer } from './components/SroAdvisorDrawer';
import { SroSignOffModal } from './components/SroSignOffModal';
import { TopShell, type ActiveTab } from './components/TopShell';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('aegis_caat_theme');
    return saved ? saved === 'dark' : true; // Aegis dark-first default
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [personaId, setPersonaId] = useState<string>('usr-vance');
  const [health, setHealth] = useState({ gcp_location: 'europe-west2', vertex_model: 'gemini-3.5-flash' });
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [dashboard, setDashboard] = useState<PortfolioDashboardPayload | null>(null);
  const [activeSystemId, setActiveSystemId] = useState<string>('SYS-LAND-02');
  const [systemDetail, setSystemDetail] = useState<SystemDetailPayload | null>(null);
  const [assessorQueue, setAssessorQueue] = useState<AssessorQueueItem[]>([]);
  const [workspaceInitialTab, setWorkspaceInitialTab] = useState<'profile' | 'controls' | 'documents' | 'remediation'>('documents');
  const [workspaceDomainId, setWorkspaceDomainId] = useState<string | null>(null);
  const [assessorFocusSystem, setAssessorFocusSystem] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    branch: 'ALL',
    programme_id: 'ALL',
    blindspot_only: false,
    q: '',
  });

  // Modals & SRO Chatbot Drawer
  const [sroDrawerOpen, setSroDrawerOpen] = useState(false);
  const [sroFocus, setSroFocus] = useState<{ id: string | null; name: string | null }>({ id: null, name: null });
  const [showTriage, setShowTriage] = useState(false);
  const [showOscal, setShowOscal] = useState(false);
  const [signOffItem, setSignOffItem] = useState<SystemWithMetrics | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('aegis_caat_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  const notify = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 4200);
  }, []);

  const loadAll = useCallback(async (targetSysId?: string) => {
    setApiPersona(personaId);
    const [h, b, d, q] = await Promise.all([
      api.health(),
      api.bootstrap(),
      api.portfolioDashboard(filters),
      api.assessorQueue(),
    ]);
    setHealth({ gcp_location: h.gcp_location, vertex_model: h.vertex_model });
    setBootstrap(b);
    setDashboard(d);
    setAssessorQueue(q.queue);

    const candidateId = targetSysId || activeSystemId;
    const allowedIds = new Set(d.systems.map((s) => s.system.id));
    const resolvedId = allowedIds.has(candidateId)
      ? candidateId
      : d.systems[0]?.system.id ?? '';
    if (resolvedId) {
      setActiveSystemId(resolvedId);
      const det = await api.systemDetail(resolvedId);
      setSystemDetail(det);
    } else {
      setSystemDetail(null);
    }
  }, [personaId, filters, activeSystemId]);

  useEffect(() => {
    loadAll().catch((err) => notify((err as Error).message, 'err'));
  }, [personaId, filters]);

  const handleSelectSystem = async (sysId: string, focusSubTab?: string, domainId?: string) => {
    setActiveSystemId(sysId);
    if (focusSubTab) {
      setWorkspaceInitialTab(focusSubTab as 'profile' | 'controls' | 'documents' | 'remediation');
    }
    setWorkspaceDomainId(domainId ?? null);
    try {
      const det = await api.systemDetail(sysId);
      setSystemDetail(det);
      setActiveTab('workspace');
    } catch (err) {
      notify((err as Error).message, 'err');
    }
  };

  if (!bootstrap || !dashboard) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center font-mono text-sm">
        Initializing Aegis CAAT Sovereign Assurance Hub (GCP europe-west2)...
      </div>
    );
  }

  const pendingAssessorCount = assessorQueue.filter((i) => !i.review.dispatched_at).length;
  const myActionCount = bootstrap.my_delegations.length + bootstrap.my_remediation_tasks.length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <TopShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        users={bootstrap.users}
        activePersona={bootstrap.active_persona}
        onChangePersona={(pid) => {
          setPersonaId(pid);
          notify('Switched active ABAC / RBAC persona — portfolio & permissions updated.');
        }}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
        onOpenSroAdvisor={() => {
          setSroFocus({ id: null, name: null });
          setSroDrawerOpen(true);
        }}
        onOpenOscal={() => setShowOscal(true)}
        pendingAssessorCount={pendingAssessorCount}
        myActionCount={myActionCount}
        gcpLocation={health.gcp_location}
        vertexModel={health.vertex_model}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-lg border shadow-xl text-xs font-medium max-w-md ${
            toast.tone === 'err'
              ? 'bg-rose-950 text-rose-100 border-rose-500/60'
              : 'bg-slate-900 text-slate-100 border-emerald-500/50'
          }`}
        >
          {toast.text}
        </div>
      )}

      <main>
        {activeTab === 'front-door' && (
          <FrontDoorView
            bootstrap={bootstrap}
            dashboard={dashboard}
            onOpenSystem={(sid, tab) => handleSelectSystem(sid, tab)}
            onOpenDashboard={() => setActiveTab('dashboard')}
            onOpenAssessor={() => setActiveTab('assessor')}
            onCreateSystem={async (body: {
              name: string;
              branch: BranchId;
              is_joint: boolean;
              programme_id: string | null;
              description: string;
              scoping_tags: string[];
              architecture_notes: string;
            }) => {
              const res = await api.createSystem(body);
              await loadAll(res.system.id);
              setActiveTab('workspace');
              notify(`Registered ${body.name} with automatic inheritance & Smart Triage!`);
            }}
          />
        )}

        {activeTab === 'dashboard' && (
          <ExecutiveDashboard
            dashboard={dashboard}
            programmes={bootstrap.programmes}
            domains={bootstrap.assurance_domains}
            filters={filters}
            onChangeFilters={setFilters}
            onOpenWorkspace={(sid, domId) => handleSelectSystem(sid, domId ? 'controls' : 'documents', domId)}
            onOpenAssessor={(sid) => {
              setAssessorFocusSystem(sid);
              setActiveTab('assessor');
            }}
            onOpenSroAdvisor={(id, name) => {
              setSroFocus({ id: id ?? null, name: name ?? null });
              setSroDrawerOpen(true);
            }}
            onOpenSignOff={(item) => setSignOffItem(item)}
            onApproveRbc={async (caseId) => {
              await api.approveRbc(caseId);
              await loadAll();
              notify(`SRO approved time-bound Risk Balance Case ${caseId} — linked discrepancy transitioned to WAIVED_BY_RBC.`);
            }}
            onResetSeed={async () => {
              await api.resetSeed();
              await loadAll('SYS-LAND-02');
              notify('Restored clean UK MOD synthetic seed dataset.');
            }}
          />
        )}

        {activeTab === 'workspace' && systemDetail && (
          <FacilitatorWorkspace
            key={`${systemDetail.system.id}-${workspaceInitialTab}-${workspaceDomainId ?? ''}`}
            detail={systemDetail}
            allSystems={dashboard.systems}
            domains={bootstrap.assurance_domains}
            users={bootstrap.users}
            activePersona={bootstrap.active_persona}
            initialSubTab={workspaceInitialTab}
            initialDomainId={workspaceDomainId}
            onSelectSystem={(sid) => handleSelectSystem(sid)}
            onOpenTriage={() => setShowTriage(true)}
            onOpenOscal={() => setShowOscal(true)}
            onRefresh={() => loadAll(systemDetail.system.id)}
            onNotify={notify}
          />
        )}

        {activeTab === 'assessor' && (
          <AssessorWorkbench
            queue={assessorQueue}
            activePersona={bootstrap.active_persona}
            initialSystemId={assessorFocusSystem}
            onRefresh={() => loadAll()}
            onNotify={notify}
          />
        )}
      </main>

      {/* Modals & Slide-Over SRO AI Advisor */}
      <SroAdvisorDrawer
        open={sroDrawerOpen}
        onClose={() => setSroDrawerOpen(false)}
        persona={bootstrap.active_persona}
        focusSystemId={sroFocus.id}
        focusSystemName={sroFocus.name}
        portfolioFilters={filters}
        scopedSystemCount={dashboard.total_systems}
      />

      {showTriage && systemDetail && (
        <SmartTriageModal
          system={systemDetail.system}
          scopingTags={bootstrap.scoping_tags}
          programmes={bootstrap.programmes}
          onClose={() => setShowTriage(false)}
          onSave={async (scopingTags, progId) => {
            await api.updateTriage(systemDetail.system.id, { scoping_tags: scopingTags, programme_id: progId });
            await loadAll(systemDetail.system.id);
            notify('Smart Triage & Programme Inheritance applied; document freshness recalculated.');
          }}
        />
      )}

      {showOscal && (systemDetail || dashboard.systems[0]) && (
        <OscalModal
          systemId={(systemDetail?.system ?? dashboard.systems[0].system).id}
          systemName={(systemDetail?.system ?? dashboard.systems[0].system).name}
          onClose={() => setShowOscal(false)}
        />
      )}

      {signOffItem && (
        <SroSignOffModal
          item={signOffItem}
          telemetryAlerts={dashboard.telemetry_alerts}
          canSign={bootstrap.active_persona.role === 'SRO' || bootstrap.active_persona.role === 'ADMIN'}
          onClose={() => setSignOffItem(null)}
          onSignSoa={async (body) => {
            await api.signSoa(body);
            await loadAll();
            notify(`Signed Statement of Assurance (${body.status}) and appended KMS hash-chained audit entry.`);
          }}
          onCreateRbc={async (body) => {
            await api.createOrSignRbc(body);
            await loadAll();
            notify('Signed time-bound Risk Balance Case & updated telemetry discrepancy state.');
          }}
        />
      )}
    </div>
  );
}
