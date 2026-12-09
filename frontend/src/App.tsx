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
import { GovUkFooter } from './components/GovUkFooter';
import { GuidanceView, type GuidanceSection } from './components/GuidanceView';
import { OscalModal } from './components/OscalModal';
import { SmartTriageModal } from './components/SmartTriageModal';
import { SroAdvisorDrawer } from './components/SroAdvisorDrawer';
import { SroSignOffModal } from './components/SroSignOffModal';
import { TopShell, type ActiveTab } from './components/TopShell';

const GUIDANCE_HASHES = new Set<GuidanceSection>([
  'glossary',
  'faq',
  'how-to-submit',
  'policies-and-documents',
]);

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const hash = window.location.hash.replace('#', '') as GuidanceSection;
    return GUIDANCE_HASHES.has(hash) ? 'guidance' : 'dashboard';
  });
  const [guidanceSection, setGuidanceSection] = useState<GuidanceSection>(() => {
    const hash = window.location.hash.replace('#', '') as GuidanceSection;
    return GUIDANCE_HASHES.has(hash) ? hash : 'glossary';
  });
  const [guidanceScrollNonce, setGuidanceScrollNonce] = useState(0);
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
    tlb_code: 'ALL',
    programme_id: 'ALL',
    blindspot_only: false,
    q: '',
  });

  const [sroDrawerOpen, setSroDrawerOpen] = useState(false);
  const [sroFocus, setSroFocus] = useState<{ id: string | null; name: string | null }>({ id: null, name: null });
  const [showTriage, setShowTriage] = useState(false);
  const [showOscal, setShowOscal] = useState(false);
  const [signOffItem, setSignOffItem] = useState<SystemWithMetrics | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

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

  const openGuidance = useCallback((section: GuidanceSection) => {
    setGuidanceSection(section);
    setGuidanceScrollNonce((n) => n + 1);
    setActiveTab('guidance');
    window.history.replaceState(null, '', `#${section}`);
  }, []);

  const handleSelectTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    const hash = window.location.hash.replace('#', '') as GuidanceSection;
    if (tab !== 'guidance' && GUIDANCE_HASHES.has(hash)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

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
      <div className="min-h-screen bg-white text-[#0b0c0c] flex flex-col items-center justify-center font-sans gap-2">
        <div className="bg-[#0b0c0c] text-white px-4 py-1.5 font-bold tracking-tight border-b-4 border-[#1d70b8]">
          GOV.UK · Aegis CAAT
        </div>
        <div className="text-sm text-[#505a5f]">
          Loading UK Defence Cyber Assurance &amp; Risk Hub (GCP europe-west2)...
        </div>
      </div>
    );
  }

  const pendingAssessorCount = assessorQueue.filter((i) => !i.review.dispatched_at).length;
  const myActionCount = bootstrap.my_delegations.length + bootstrap.my_remediation_tasks.length;

  return (
    <div className="min-h-screen bg-white text-[#0b0c0c] flex flex-col">
      <TopShell
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        users={bootstrap.users}
        activePersona={bootstrap.active_persona}
        onChangePersona={(pid) => {
          setPersonaId(pid);
          notify('Switched active ABAC / RBAC persona — portfolio and permissions updated.');
        }}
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
          className={`fixed bottom-4 right-4 z-50 px-4 py-3 border-2 shadow-xl text-xs font-bold max-w-md ${
            toast.tone === 'err'
              ? 'bg-[#fdf4f3] text-[#942514] border-[#d4351c]'
              : 'bg-[#f0f8f4] text-[#005a30] border-[#00703c]'
          }`}
        >
          {toast.text}
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'front-door' && (
          <FrontDoorView
            bootstrap={bootstrap}
            dashboard={dashboard}
            onOpenSystem={(sid, tab) => handleSelectSystem(sid, tab)}
            onOpenDashboard={() => handleSelectTab('dashboard')}
            onOpenAssessor={() => handleSelectTab('assessor')}
            onOpenGuidance={openGuidance}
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
              notify(`Registered ${body.name} with automatic inheritance and Smart Triage.`);
            }}
          />
        )}

        {activeTab === 'dashboard' && (
          <ExecutiveDashboard
            dashboard={dashboard}
            programmes={bootstrap.programmes}
            domains={bootstrap.assurance_domains}
            tlbCatalog={bootstrap.tlb_catalog}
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

        {activeTab === 'guidance' && (
          <GuidanceView
            initialSection={guidanceSection}
            scrollNonce={guidanceScrollNonce}
            policyExcerpts={bootstrap.policy_excerpts}
            onBackToFrontDoor={() => handleSelectTab('front-door')}
            onNavigateTab={handleSelectTab}
          />
        )}
      </main>

      {activeTab !== 'workspace' && <GovUkFooter onOpenGuidance={openGuidance} />}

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
            notify('Smart Triage and Programme Inheritance applied; document freshness recalculated.');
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
            notify('Signed time-bound Risk Balance Case and updated telemetry discrepancy state.');
          }}
        />
      )}
    </div>
  );
}
