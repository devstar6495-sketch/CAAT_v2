import type {
  AssessorQueueItem,
  BootstrapPayload,
  DeliveryChatResponse,
  DocType,
  PortfolioDashboardPayload,
  SroChatResponse,
  SystemDetailPayload,
} from '../types/aegis';

let activePersonaId = 'usr-vance';

export function setApiPersona(personaId: string) {
  activePersonaId = personaId;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Aegis-Persona': activePersonaId,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => apiFetch<{ ok: boolean; gcp_project: string; gcp_location: string; vertex_model: string; audit_chain_valid: boolean }>('/api/v1/health'),
  bootstrap: () => apiFetch<BootstrapPayload>('/api/v1/bootstrap'),
  resetSeed: () => apiFetch<{ ok: boolean }>('/api/v1/admin/reset-seed', { method: 'POST' }),

  portfolioDashboard: (params?: {
    branch?: string;
    tlb_code?: string;
    programme_id?: string;
    lifecycle_stage?: string;
    blindspot_only?: boolean;
    q?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.branch && params.branch !== 'ALL') sp.set('branch', params.branch);
    if (params?.tlb_code && params.tlb_code !== 'ALL') sp.set('tlb_code', params.tlb_code);
    if (params?.programme_id && params.programme_id !== 'ALL') sp.set('programme_id', params.programme_id);
    if (params?.lifecycle_stage && params.lifecycle_stage !== 'ALL') sp.set('lifecycle_stage', params.lifecycle_stage);
    if (params?.blindspot_only) sp.set('blindspot_only', 'true');
    if (params?.q?.trim()) sp.set('q', params.q.trim());
    const qs = sp.toString();
    return apiFetch<PortfolioDashboardPayload>(`/api/v1/portfolio/dashboard${qs ? `?${qs}` : ''}`);
  },

  createSystem: (body: {
    name: string;
    branch: string;
    is_joint: boolean;
    programme_id: string | null;
    description: string;
    scoping_tags: string[];
    architecture_notes?: string;
  }) => apiFetch<{ system: { id: string } }>('/api/v1/systems', { method: 'POST', body: JSON.stringify(body) }),

  systemDetail: (systemId: string) => apiFetch<SystemDetailPayload>(`/api/v1/systems/${systemId}`),

  updateTriage: (systemId: string, body: { scoping_tags: string[]; programme_id: string | null }) =>
    apiFetch(`/api/v1/systems/${systemId}/triage`, { method: 'PATCH', body: JSON.stringify(body) }),

  patchProfile: (
    systemId: string,
    patches: Array<{ field_key: string; value: string; provenance: string; source_note?: string; explicit_override?: boolean }>
  ) => apiFetch(`/api/v1/systems/${systemId}/profile`, { method: 'PATCH', body: JSON.stringify({ patches }) }),

  confirmAllDrafted: (systemId: string) =>
    apiFetch<{ confirmed_fields: number; confirmed_controls: number }>(`/api/v1/systems/${systemId}/profile/confirm-all`, {
      method: 'POST',
    }),

  patchControl: (
    systemId: string,
    controlId: string,
    body: {
      claim_status?: string;
      answer_text?: string;
      provenance?: string;
      source_note?: string;
      local_working_note?: string;
      explicit_override?: boolean;
    }
  ) =>
    apiFetch(`/api/v1/systems/${systemId}/controls/${controlId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  delegateControl: (
    systemId: string,
    controlId: string,
    body: { delegated_to_user_id: string | null; delegation_due_at?: string | null; delegation_note?: string }
  ) =>
    apiFetch(`/api/v1/systems/${systemId}/controls/${controlId}/delegate`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  uploadDocument: (
    systemId: string,
    body: {
      doc_type: DocType;
      title: string;
      version: string;
      filename: string;
      mime_type: string;
      issued_at?: string;
      expires_at?: string;
      content_text?: string;
      content_base64?: string;
    }
  ) => apiFetch(`/api/v1/systems/${systemId}/documents`, { method: 'POST', body: JSON.stringify(body) }),

  deleteDocument: (systemId: string, docId: string) =>
    apiFetch(`/api/v1/systems/${systemId}/documents/${docId}`, { method: 'DELETE' }),

  submitSnapshot: (systemId: string) =>
    apiFetch(`/api/v1/systems/${systemId}/submissions`, { method: 'POST' }),

  assessorQueue: () => apiFetch<{ queue: AssessorQueueItem[] }>('/api/v1/assessor/queue'),

  runAssessorAiAudit: (systemId: string) =>
    apiFetch(`/api/v1/assessor/systems/${systemId}/run-ai-audit`, { method: 'POST' }),

  updateAssessorReview: (
    reviewId: string,
    body: {
      assessor_decision?: string;
      executive_summary?: string;
      remediation_brief_md?: string;
      add_task?: { party: 'PROJECT_LEAD' | 'ASSURER'; priority: string; title: string; action_detail: string; control_id?: string };
    }
  ) => apiFetch(`/api/v1/assessor/reviews/${reviewId}`, { method: 'PATCH', body: JSON.stringify(body) }),

  dispatchReview: (
    reviewId: string,
    body: { assessor_decision: string; remediation_brief_md?: string; notify_channels: string[] }
  ) =>
    apiFetch<{ dispatched_tasks_count: number }>(`/api/v1/assessor/reviews/${reviewId}/dispatch`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  recordControlVerdict: (systemId: string, controlId: string, body: { verdict: string; assessor_note: string }) =>
    apiFetch(`/api/v1/assessor/systems/${systemId}/controls/${controlId}/verdict`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateTaskStatus: (taskId: string, status: string) =>
    apiFetch(`/api/v1/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  signSoa: (body: { system_id: string; status: 'VALID' | 'RISK_ACCEPTED' | 'ESCALATED'; valid_months: number; rationale: string }) =>
    apiFetch('/api/v1/governance/soa', { method: 'POST', body: JSON.stringify(body) }),

  createOrSignRbc: (body: {
    system_id: string;
    control_id: string;
    case_type: 'POAM' | 'RBC';
    title: string;
    rationale: string;
    compensating_controls: string;
    severity: string;
    owner_name: string;
    due_days: number;
    waives_telemetry_id?: string | null;
    approve_immediately: boolean;
  }) => apiFetch('/api/v1/governance/rbc', { method: 'POST', body: JSON.stringify(body) }),

  approveRbc: (caseId: string) =>
    apiFetch(`/api/v1/governance/rbc/${caseId}/approve`, { method: 'POST' }),

  exportOscal: (systemId: string, opts?: { injectFreeText?: boolean; injectBinary?: boolean }) => {
    const sp = new URLSearchParams();
    if (opts?.injectFreeText) sp.set('inject_free_text', 'true');
    if (opts?.injectBinary) sp.set('inject_binary', 'true');
    const qs = sp.toString();
    return apiFetch<{
      payload: Record<string, unknown>;
      validation: { valid: boolean; verdict: string; violations: Array<{ stage: string; field: string; reason: string }> };
      stripped_local_notes_preview: Array<{ control_id: string; note: string }>;
    }>(`/api/v1/systems/${systemId}/export/oscal${qs ? `?${qs}` : ''}`);
  },

  deliveryChat: (body: {
    system_id: string;
    message: string;
    mode?: 'chat' | 'precheck' | 'draft-section';
    target_doc_type?: string;
  }) => apiFetch<DeliveryChatResponse>('/api/v1/agents/delivery/chat', { method: 'POST', body: JSON.stringify(body) }),

  sroChat: (body: { message: string; system_id?: string | null; portfolio_filters?: Record<string, unknown> }) =>
    apiFetch<SroChatResponse>('/api/v1/agents/sro/chat', { method: 'POST', body: JSON.stringify(body) }),
};
