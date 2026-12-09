export type GlossaryCategory =
  | 'Governance & Policy'
  | 'Assurance & Risk'
  | 'Technical & Evidence'
  | 'Platform & AI';

export interface GlossaryEntry {
  id: string;
  term: string;
  fullName: string;
  category: GlossaryCategory;
  definition: string;
  reference: string;
}

export type FaqCategory =
  | 'Getting Started'
  | 'Controls & Evidence'
  | 'Executive Risk & TLBs'
  | 'Security & AI';

export interface FaqItem {
  id: string;
  question: string;
  category: FaqCategory;
  answer: string;
  relatedAction?: {
    label: string;
    target: 'front-door' | 'dashboard' | 'workspace' | 'assessor';
  };
}

export const GLOSSARY_CATEGORIES: GlossaryCategory[] = [
  'Governance & Policy',
  'Assurance & Risk',
  'Technical & Evidence',
  'Platform & AI',
];

export const FAQ_CATEGORIES: FaqCategory[] = [
  'Getting Started',
  'Controls & Evidence',
  'Executive Risk & TLBs',
  'Security & AI',
];

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    id: '1la-2la',
    term: '1LA / 2LA',
    fullName: 'First-Line & Second-Line Assurance',
    category: 'Governance & Policy',
    definition:
      'Independent cyber assurance tiers under UK MOD governance. 1LA provides command-level assurance review, while 2LA (such as CyDR or CySAAS) provides independent Defence-wide scrutiny before Senior Responsible Owner (SRO) sign-off. In Aegis CAAT, 1LA and 2LA roles are strictly read-only on Delivery Team answers to preserve Separation of Duties.',
    reference: 'JSP 440 Leaflet 5C',
  },
  {
    id: 'abac',
    term: 'ABAC',
    fullName: 'Attribute-Based Access Control',
    category: 'Platform & AI',
    definition:
      'Fine-grained access control enforced on every API route and AI tool call using user clearance sphere, authorised Defence branches, compartment tags, and role. ABAC ensures SROs, Delivery Leads, and Assessors only see capabilities they are cleared to inspect.',
    reference: 'Aegis CAAT SDD §3.1',
  },
  {
    id: 'blindspot',
    term: 'Blindspot',
    fullName: 'Assurance Blindspot ("Green Watermelon")',
    category: 'Assurance & Risk',
    definition:
      'A high-risk capability claiming a strong Self-Attested score (>= 75%) while simultaneously exhibiting severe live telemetry risk (>= 4 active critical CVEs or >= 2 unresolved CySOC/Tenable contradictions). Flagged in red across the Executive Portfolio, Scatter Matrix, and TLB Spider diagrams.',
    reference: 'Canonical Rules Engine (scoring.py)',
  },
  {
    id: 'caf',
    term: 'CAF',
    fullName: 'NCSC Cyber Assessment Framework',
    category: 'Governance & Policy',
    definition:
      'Outcome-focused security framework published by the UK National Cyber Security Centre (NCSC) covering managing risk, protecting against cyber attack, detecting events, and minimising impact. Aegis CAAT cross-maps granular controls to both NCSC CAF and JSP 440 SbD.',
    reference: 'NCSC CAF v3.2',
  },
  {
    id: 'cato',
    term: 'cATO',
    fullName: 'Continuous Authority to Operate',
    category: 'Assurance & Risk',
    definition:
      'An ongoing assurance operating model replacing static, point-in-time paper accreditation with continuous automated telemetry monitoring, living evidence freshness tracking, and rapid Risk Balance Case updates.',
    reference: 'JSP 440 Leaflet 5C',
  },
  {
    id: 'cydr-cysaas',
    term: 'CyDR / CySAAS',
    fullName: 'Cyber Defence & Risk / Cyber Security as a Service',
    category: 'Governance & Policy',
    definition:
      'UK MOD Second-Line Assurance (2LA) and Defence cyber risk authorities responsible for independent scrutiny of high-value, joint, and multi-domain capability assurance submissions.',
    reference: 'UK Strategic Command',
  },
  {
    id: 'cysoc',
    term: 'CySOC',
    fullName: 'Defence Cyber Security Operations Centre',
    category: 'Assurance & Risk',
    definition:
      'Operational cyber monitoring centre supplying live telemetry, vulnerability findings, and configuration drift alerts. Aegis CAAT cross-examines CySOC/Tenable signals against self-attested control claims to compute Assessor-Verified Effective posture.',
    reference: 'Live Telemetry Feed',
  },
  {
    id: 'dpia',
    term: 'DPIA',
    fullName: 'Data Protection Impact Assessment',
    category: 'Technical & Evidence',
    definition:
      'Mandatory assurance artefact evaluating personal data processing risks under UK GDPR and the Data Protection Act 2018. Tracked automatically in the Evidence Document Vault for completeness and calendar expiry.',
    reference: 'Evidence Vault Core Artefact',
  },
  {
    id: 'dual-staleness',
    term: 'Dual Staleness',
    fullName: 'Calendar Expiry + Architecture-Drift Staleness Engine',
    category: 'Technical & Evidence',
    definition:
      'Aegis CAAT marks an assurance document stale for two independent reasons: (1) Calendar Expiry (e.g., an ITHC older than 12 months), or (2) Architecture Drift (an HLD/LLD or test produced before the system recorded a material architecture change). Stale documents automatically discount verified posture.',
    reference: 'Aegis CAAT SDD §4.3',
  },
  {
    id: 'hld-lld',
    term: 'HLD / LLD',
    fullName: 'High-Level Design / Low-Level Design',
    category: 'Technical & Evidence',
    definition:
      'Core system architecture documents detailing trust boundaries, data flows, cryptographic modules, and hosting topology. Parsed by the Aegis Document Pipeline to map page- and section-level coverage across applicable controls.',
    reference: 'Evidence Vault Core Artefact',
  },
  {
    id: 'ithc',
    term: 'ITHC',
    fullName: 'IT Health Check',
    category: 'Technical & Evidence',
    definition:
      'Independent CREST/CHECK penetration test and vulnerability assessment of a Defence system. Aegis CAAT tracks ITHC expiry windows, compares findings against claimed controls, and highlights overdue remediation.',
    reference: 'NCSC CHECK / JSP 440',
  },
  {
    id: 'jsp-440',
    term: 'JSP 440 Leaflet 5C',
    fullName: 'Joint Service Publication 440 — Secure by Design',
    category: 'Governance & Policy',
    definition:
      'The authoritative UK MOD policy mandating continuous Secure by Design (SbD) across the full CADMID capability lifecycle, anchored on 7 SbD Principles (SbD-P1 through SbD-P7) and SRO-signed Statements of Assurance.',
    reference: 'MOD Policy Mandate',
  },
  {
    id: 'jsp-604',
    term: 'JSP 604',
    fullName: 'Defence Manual of Information & Communications Technology',
    category: 'Governance & Policy',
    definition:
      'UK MOD rules governing network interconnection, cross-domain gateways, boundary protection, and technical compliance across Defence networks (MODNET, MODCloud, and deployed tactical environments).',
    reference: 'MOD ICT Interoperability Policy',
  },
  {
    id: 'mdi',
    term: 'MDI',
    fullName: 'Multi-Domain Integration',
    category: 'Governance & Policy',
    definition:
      'UK Defence doctrine uniting Land (Army), Maritime (Royal Navy), Air (RAF), Cyber & Electromagnetic, and Space capabilities into a coherent, interoperable joint enterprise.',
    reference: 'UK Defence Doctrine',
  },
  {
    id: 'oscal',
    term: 'OSCAL 1.1.2',
    fullName: 'Open Security Controls Assessment Language (NIST)',
    category: 'Technical & Evidence',
    definition:
      'Machine-readable JSON standard for exchanging System Security Plans, assessment findings, and PoA&M packages. Aegis CAAT exports strict allow-list sanitized OSCAL 1.1.2 bundles with quarantine checks ready for Cross-Domain Solution (CDS) Low-to-High transfer.',
    reference: 'ADR-0001 · NIST OSCAL',
  },
  {
    id: 'poam',
    term: 'PoA&M',
    fullName: 'Plan of Action and Milestones',
    category: 'Assurance & Risk',
    definition:
      'Time-bound tracking record linking an open vulnerability, control gap, or assessor finding to a named owner, target closure date, and compensating controls. Tracked live on both the Executive Portfolio and Facilitator Workspace.',
    reference: 'JSP 440 / OSCAL POA&M',
  },
  {
    id: 'programme-inheritance',
    term: 'Programme Inheritance',
    fullName: 'Parent Programme / Platform Control Inheritance',
    category: 'Platform & AI',
    definition:
      'Mechanism allowing capabilities hosted on an already-assured platform (such as MODCloud Official-Sensitive or Type 26 Fleet Infrastructure) to automatically inherit verified common controls instead of re-answering them from scratch.',
    reference: 'ADR-0002 · SDD §4.1',
  },
  {
    id: 'provenance',
    term: 'Provenance Guard',
    fullName: 'Field-Level Authoring Provenance (Empty / Auto-Drafted / Confirmed)',
    category: 'Platform & AI',
    definition:
      'Every profile field and control response records whether it is empty, AI auto-drafted, or human-confirmed. Delivery Co-Pilot is blocked from silently overwriting human-confirmed facts without explicit override.',
    reference: 'Aegis CAAT SDD §5.1',
  },
  {
    id: 'rbc',
    term: 'RBC',
    fullName: 'Risk Balance Case',
    category: 'Assurance & Risk',
    definition:
      'Formal, time-bound governance decision signed by an SRO accepting residual cyber risk alongside documented compensating controls and an expiry date. Approving an RBC transitions a linked CySOC discrepancy to WAIVED_BY_RBC while keeping full audit traceability.',
    reference: 'JSP 440 Risk Acceptance',
  },
  {
    id: 'sbd',
    term: 'SbD',
    fullName: 'Secure by Design (7 Principles: SbD-P1 to SbD-P7)',
    category: 'Governance & Policy',
    definition:
      'UK MOD methodology embedding security continuously from initiation through disposal. Measured in Aegis CAAT on a 0.0–5.0 maturity scale (target 4.0) across 7 axes: Define Context, Plan Activities, Continuous Risk, Security Controls, Supply Chain, Assure & Test, and Through-Life.',
    reference: 'JSP 440 Leaflet 5C',
  },
  {
    id: 'sbom',
    term: 'SBOM',
    fullName: 'Software Bill of Materials (CycloneDX / SPDX)',
    category: 'Technical & Evidence',
    definition:
      'Structured inventory of third-party libraries, container layers, and dependencies inside a capability. Automatically required when a system selects the DEVSECOPS_PIPELINE Smart Triage tag to support SbD-P5 Supply Chain assurance.',
    reference: 'SbD-P5 Supply Chain',
  },
  {
    id: 'smart-triage',
    term: 'Smart Triage',
    fullName: 'Architectural Auto-Scoping Engine',
    category: 'Platform & AI',
    definition:
      'Six architectural tags (such as MODCloud, Tactical Edge, Cross-Domain Diode, or DevSecOps Pipeline) selected at registration to automatically trim non-applicable controls (AUTO_NOT_APPLICABLE) and tailor required evidence documents.',
    reference: 'ADR-0002 · Front Door',
  },
  {
    id: 'soa',
    term: 'SoA',
    fullName: 'Statement of Assurance',
    category: 'Governance & Policy',
    definition:
      'Formal declaration signed by the Senior Responsible Owner confirming a capability meets agreed Secure by Design risk appetite for a defined validity period. Recorded in Aegis CAAT with a SHA-256 hash-chained immutable audit entry.',
    reference: 'JSP 440 SoA Lifecycle',
  },
  {
    id: 'sro',
    term: 'SRO',
    fullName: 'Senior Responsible Owner',
    category: 'Governance & Policy',
    definition:
      'Accountable executive leader owning a Defence programme or capability risk appetite, responsible for reviewing Verified vs. Self-Attested posture, drilling into TLB spider diagrams, and signing SoAs and time-bound RBCs.',
    reference: 'MOD Governance Roles',
  },
  {
    id: 'tlb',
    term: 'TLB',
    fullName: 'Top Level Budget (Command Area)',
    category: 'Governance & Policy',
    definition:
      'Major UK MOD organisational and budgetary groupings — Army Command, Navy Command, Air Command, UK Strategic Command (UKStratCom), and DE&S / Defence Digital. Mapped across all 7 SbD principles in the Executive Portfolio 3-Level Spider Diagram.',
    reference: 'ADR-0005 · SDD v1.2.0',
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-register-system',
    category: 'Getting Started',
    question: 'How do I register a new capability or system without filling in 108 blank controls?',
    answer:
      'Select your Defence Service Domain on the Front Door page and click "Register system". Choose an existing Parent Programme (for example MODCloud Official-Sensitive or Type 26 Fleet Infrastructure) to automatically inherit verified platform controls, then tick the Architectural Smart Triage tags that match your design. Aegis CAAT automatically marks irrelevant controls as AUTO_NOT_APPLICABLE and opens the Facilitator Workspace ready for AI-assisted drafting.',
    relatedAction: { label: 'Go to Front door registration', target: 'front-door' },
  },
  {
    id: 'faq-programme-inheritance',
    category: 'Controls & Evidence',
    question: 'How does Programme Inheritance work when my team runs multiple systems?',
    answer:
      'When systems share a parent hosting platform or programme with an active Statement of Assurance, common infrastructure controls (physical security, sovereign cloud boundaries, baseline IAM, and logging) inherit automatically as INHERITED_VERIFIED. You only answer and upload evidence for controls unique to your application layer. If the parent programme SoA expires, inherited controls automatically flip to INHERITED_STALE so nothing slips past unnoticed.',
    relatedAction: { label: 'Open Facilitator workspace', target: 'workspace' },
  },
  {
    id: 'faq-self-vs-verified',
    category: 'Executive Risk & TLBs',
    question: 'What is the difference between Self-Attested % and Assessor-Verified Effective %?',
    answer:
      'Self-Attested % reflects what the Delivery Team claims they have implemented. Assessor-Verified Effective % is the objective score shown to SROs: it discounts controls contradicted by live CySOC or Tenable telemetry alerts, penalises expired or architecture-drift stale documents, and requires 1LA/2LA confirmation where discrepancies exist. Comparing both scores side by side immediately exposes "green watermelon" blindspots.',
    relatedAction: { label: 'View Executive portfolio', target: 'dashboard' },
  },
  {
    id: 'faq-tlb-spider',
    category: 'Executive Risk & TLBs',
    question: 'How do SROs and Command Leaders use the TLB vs. Secure by Design Spider Diagram?',
    answer:
      'On the Executive Portfolio page, the interactive 7-axis Spider Diagram maps all 7 JSP 440 SbD Principles (SbD-P1 to SbD-P7) against the 4.0/5.0 target ring. Level 1 displays the Whole-Defence mean overlaid with toggleable Top Level Budgets (Army Command, Navy Command, Air Command, UK Strategic Command, DE&S / Defence Digital). Clicking any TLB drills into Level 2 (all projects in that Command), and clicking a project opens Level 3 comparing that single capability against its parent TLB average and highlighting CySOC discrepancy axes in red.',
    relatedAction: { label: 'Open TLB spider diagram', target: 'dashboard' },
  },
  {
    id: 'faq-blindspot-rule',
    category: 'Executive Risk & TLBs',
    question: 'When is a system flagged as a Blindspot, and how do we clear it?',
    answer:
      'A single server-side rules engine flags a system as a Blindspot when Self-Attested posture is 75% or higher while live telemetry shows 4 or more critical CVEs or 2 or more unresolved CySOC discrepancies. To clear a Blindspot legitimately, either remediate the underlying vulnerability/control gap and obtain Assessor re-verification, or have the SRO formally sign a time-bound Risk Balance Case (RBC) documenting compensating controls and a remediation deadline.',
    relatedAction: { label: 'Inspect Blindspot matrix', target: 'dashboard' },
  },
  {
    id: 'faq-dual-staleness',
    category: 'Controls & Evidence',
    question: 'Why is an uploaded HLD or ITHC marked "Arch-Drift Stale" even though it has not expired?',
    answer:
      'Aegis CAAT runs a Dual Staleness engine. Even if a document is within its calendar validity window (for example, an ITHC less than 12 months old), it is automatically flagged ARCH_DRIFT_STALE if the system recorded a material architecture change after the document was issued. Upload an updated artefact or addendum in the Evidence Vault to restore CURRENT status.',
    relatedAction: { label: 'Check evidence freshness', target: 'workspace' },
  },
  {
    id: 'faq-separation-of-duties',
    category: 'Security & AI',
    question: 'Why are some edit or sign-off buttons disabled when I switch personas?',
    answer:
      'Aegis CAAT enforces strict UK MOD Separation of Duties on the backend API. Delivery Leads and SMEs author answers and upload evidence (SMEs can only edit controls delegated to them); 1LA/2LA Assessors can only issue independent verdicts and dispatch Remediation Packs (never alter Delivery answers); and only SRO or Admin personas can sign Statements of Assurance or approve Risk Balance Cases. Use the top-right persona switcher to test each role.',
    relatedAction: { label: 'Open Assessor workbench', target: 'assessor' },
  },
  {
    id: 'faq-assessor-loop',
    category: 'Controls & Evidence',
    question: 'What happens when a Delivery Team submits a dossier to 1LA / 2LA Assessors?',
    answer:
      'Submitting freezes an immutable Submission Snapshot so Delivery Teams can continue drafting revision N+1 without corrupting the audited baseline. The Assessor Pre-Audit AI cross-checks attested answers against uploaded evidence and live CySOC telemetry to draft structured findings. A human Assessor reviews and approves the draft with 1 click, pushing linked Remediation Tasks directly into the Project Lead workspace.',
    relatedAction: { label: 'Review Assessor workbench', target: 'assessor' },
  },
  {
    id: 'faq-ai-safety',
    category: 'Security & AI',
    question: 'Can the AI agents overwrite my confirmed answers or approve risks automatically?',
    answer:
      'No. Delivery Co-Pilot obeys a strict Provenance Guard — it only drafts into empty or auto-drafted fields and never silently overwrites human-confirmed statements. Agent 2 (SRO Portfolio Advisor) is strictly read-only and ABAC-scoped to the current user clearance. Agent 3 (Assessor Pre-Audit) prepares draft findings only; every verdict, dispatch, SoA, and RBC requires an explicit human action recorded in the SHA-256 hash-chained audit ledger.',
  },
  {
    id: 'faq-classification',
    category: 'Security & AI',
    question: 'What security classification can I enter into Aegis CAAT, and how does SECRET transfer work?',
    answer:
      'This platform is strictly scoped to OFFICIAL and OFFICIAL-SENSITIVE (UK Eyes Only) data hosted in sovereign UK GCP (europe-west2, London). Never enter SECRET or TOP SECRET information — a built-in Classification Hygiene Gate automatically blocks prohibited markings with HTTP 422. For capabilities needing Low-to-High transfer, use the top-bar "OSCAL 1.1.2" export to generate a sanitized, quarantine-checked NIST OSCAL package ready for Cross-Domain Solution (CDS) review.',
  },
  {
    id: 'faq-sro-chatbot',
    category: 'Executive Risk & TLBs',
    question: 'What questions can I ask the SRO AI Portfolio Advisor?',
    answer:
      'Click "Ask SRO AI" in the top header (or inside the Executive Portfolio and Spider Diagram) to ask natural-language questions across your authorised systems — such as comparing TLB maturity across all 7 SbD principles, identifying expiring SoAs and stale documents, simulating the posture impact of closing critical CVEs, or drafting a time-bound Risk Balance Case rationale grounded in live system metrics.',
    relatedAction: { label: 'Go to Executive portfolio', target: 'dashboard' },
  },
  {
    id: 'faq-version-control',
    category: 'Getting Started',
    question: 'How are changes to the Aegis CAAT System Design Document (SDD) tracked?',
    answer:
      'Aegis CAAT follows a Docs-as-Code workflow in Git. Every architectural evolution (such as v1.1.0 GOV.UK Design System, v1.2.0 TLB Spider Diagrams, and v1.4.0 Front Door Glossary & FAQ) is captured in docs/SYSTEM_DESIGN.md alongside an immutable Architecture Decision Record (ADR) and a semantic release tag (sdd-v1.x.y).',
  },
];
