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
  | 'How to Submit'
  | 'Getting Started'
  | 'Controls & Evidence'
  | 'Executive Risk & TLBs'
  | 'Security & AI';

export interface ExternalReferenceLink {
  label: string;
  url: string;
  source: string;
}

export interface FaqItem {
  id: string;
  question: string;
  category: FaqCategory;
  answer: string;
  policyLinks?: ExternalReferenceLink[];
  relatedAction?: {
    label: string;
    target: 'front-door' | 'dashboard' | 'workspace' | 'assessor';
  };
}

export type PolicyCategory =
  | 'Secure by Design & MOD Policy'
  | 'Supply Chain & Supplier Assurance'
  | 'Testing, Cloud & Data Protection'
  | 'Cross-Domain & Standards';

export interface PolicyDocumentLink {
  id: string;
  code: string;
  title: string;
  publisher: string;
  category: PolicyCategory;
  summary: string;
  url: string;
}

export interface SubmissionDocRequirement {
  docType: string;
  name: string;
  whenRequired: string;
  whatToInclude: string;
  freshnessRule: string;
  guidanceLink: ExternalReferenceLink;
}

export interface SubmissionStep {
  stepNumber: number;
  title: string;
  summary: string;
  checklist: string[];
  appTarget: 'front-door' | 'workspace' | 'assessor' | 'dashboard';
  appActionLabel: string;
  policyLinks: ExternalReferenceLink[];
}

export const GLOSSARY_CATEGORIES: GlossaryCategory[] = [
  'Governance & Policy',
  'Assurance & Risk',
  'Technical & Evidence',
  'Platform & AI',
];

export const FAQ_CATEGORIES: FaqCategory[] = [
  'How to Submit',
  'Getting Started',
  'Controls & Evidence',
  'Executive Risk & TLBs',
  'Security & AI',
];

export const POLICY_CATEGORIES: PolicyCategory[] = [
  'Secure by Design & MOD Policy',
  'Supply Chain & Supplier Assurance',
  'Testing, Cloud & Data Protection',
  'Cross-Domain & Standards',
];

export const ASSURANCE_POLICY_LINKS: PolicyDocumentLink[] = [
  {
    id: 'govuk-sbd-collection',
    code: 'Secure by Design',
    title: 'UK Government Secure by Design collection',
    publisher: 'GOV.UK / Cabinet Office',
    category: 'Secure by Design & MOD Policy',
    summary:
      'Official UK government Secure by Design principles, practical activities, and risk-driven delivery guidance aligned with MOD JSP 440 Leaflet 5C.',
    url: 'https://www.gov.uk/government/collections/secure-by-design',
  },
  {
    id: 'mod-sbd-problem-book',
    code: 'MOD / Dstl SbD',
    title: 'MOD Secure by Design Problem Book',
    publisher: 'Ministry of Defence (Dstl) · GOV.UK',
    category: 'Secure by Design & MOD Policy',
    summary:
      'Dstl publication detailing real-world Defence Secure by Design engineering, legacy platform, and supply-chain assurance challenges.',
    url: 'https://www.gov.uk/government/publications/secure-by-design-problem-book',
  },
  {
    id: 'govuk-gscp',
    code: 'GSCP',
    title: 'Government Security Classifications Policy',
    publisher: 'Cabinet Office · GOV.UK',
    category: 'Secure by Design & MOD Policy',
    summary:
      'Mandatory marking, handling, and protection rules for OFFICIAL, OFFICIAL-SENSITIVE, SECRET, and TOP SECRET information across HM Government.',
    url: 'https://www.gov.uk/government/publications/government-security-classifications/government-security-classifications-policy-html',
  },
  {
    id: 'mod-jsp-740',
    code: 'JSP 740',
    title: 'Acceptable Use Policy for MOD ICT and Services (JSP 740)',
    publisher: 'Ministry of Defence · GOV.UK',
    category: 'Secure by Design & MOD Policy',
    summary:
      'Ministry of Defence rules for acceptable operation, user behaviour, and security responsibilities across Defence ICT networks and services.',
    url: 'https://www.gov.uk/government/publications/acceptable-use-policy-jsp-740',
  },
  {
    id: 'maa-ra-5890',
    code: 'MAA RA 5890',
    title: 'RA 5890: Cyber Security for Airworthiness & Air Safety',
    publisher: 'Military Aviation Authority · GOV.UK',
    category: 'Secure by Design & MOD Policy',
    summary:
      'Mandatory airworthiness cyber security requirements for Air Command and aviation type designs, repairs, and safety-critical modifications.',
    url: 'https://www.gov.uk/government/publications/regulatory-article-ra-5890-cyber-security-for-airworthiness-and-air-safety-type-design-and-changes-repairs-to-type-design',
  },
  {
    id: 'defstan-05138',
    code: 'Def Stan 05-138',
    title: 'Cyber Security for Defence Suppliers (Def Stan 05-138, Issue 4)',
    publisher: 'Ministry of Defence · GOV.UK',
    category: 'Supply Chain & Supplier Assurance',
    summary:
      'Mandatory supplier cyber security control tiers (Cyber Risk Profiles Level 0–3) supporting SbD-P5 supply chain assurance and DEFCON 658 contracts.',
    url: 'https://www.gov.uk/government/publications/cyber-security-for-defence-suppliers-def-stan-05-138-issue-4',
  },
  {
    id: 'mod-csm',
    code: 'MOD CSM',
    title: 'Ministry of Defence Cyber Security Model (CSM)',
    publisher: 'Ministry of Defence · GOV.UK',
    category: 'Supply Chain & Supplier Assurance',
    summary:
      'How MOD delivery teams assess contract cyber risk profiles and verify prime and sub-tier supplier cyber compliance.',
    url: 'https://www.gov.uk/guidance/cyber-security-model',
  },
  {
    id: 'mod-dcpp',
    code: 'DCPP',
    title: 'Defence Cyber Protection Partnership (DCPP)',
    publisher: 'Ministry of Defence · GOV.UK',
    category: 'Supply Chain & Supplier Assurance',
    summary:
      'Joint MOD, NCSC, and industry partnership guidance for strengthening cyber resilience across the UK Defence supply chain.',
    url: 'https://www.gov.uk/guidance/defence-cyber-protection-partnership',
  },
  {
    id: 'ncsc-supply-chain',
    code: 'NCSC Supply Chain',
    title: 'NCSC Assessing Supply Chain Cyber Security',
    publisher: 'NCSC',
    category: 'Supply Chain & Supplier Assurance',
    summary:
      'Practical NCSC methodology for understanding supplier dependencies, SBOM expectations, and proportionate assurance evidence.',
    url: 'https://www.ncsc.gov.uk/collection/assess-supply-chain-cyber-security',
  },
  {
    id: 'ncsc-caf',
    code: 'NCSC CAF',
    title: 'NCSC Cyber Assessment Framework (CAF)',
    publisher: 'NCSC',
    category: 'Testing, Cloud & Data Protection',
    summary:
      'Outcome-based UK cyber resilience framework (4 objectives, 14 principles) cross-mapped across Aegis CAAT granular controls and GovAssure.',
    url: 'https://www.ncsc.gov.uk/collection/cyber-assessment-framework',
  },
  {
    id: 'govuk-ithc',
    code: 'ITHC Guidance',
    title: 'IT Health Check (ITHC) Supporting Guidance',
    publisher: 'GOV.UK',
    category: 'Testing, Cloud & Data Protection',
    summary:
      'How to scope, commission, review, and remediate an IT Health Check penetration test prior to assurance submission.',
    url: 'https://www.gov.uk/government/publications/it-health-check-ithc-supporting-guidance/it-health-check-ithc-supporting-guidance',
  },
  {
    id: 'ncsc-check',
    code: 'NCSC CHECK',
    title: 'NCSC CHECK Penetration Testing Scheme',
    publisher: 'NCSC',
    category: 'Testing, Cloud & Data Protection',
    summary:
      'Approved penetration testing companies and CHECK Team Leader standards required for UK Government and MOD ITHC evidence.',
    url: 'https://www.ncsc.gov.uk/schemes/check/introduction',
  },
  {
    id: 'ncsc-design-principles',
    code: 'NCSC Design',
    title: 'NCSC Cyber Security Design Principles',
    publisher: 'NCSC',
    category: 'Testing, Cloud & Data Protection',
    summary:
      'Foundational architecture patterns (context, attack surface minimisation, defence in depth, recovery) expected inside HLD/LLD artefacts.',
    url: 'https://www.ncsc.gov.uk/collection/cyber-security-design-principles',
  },
  {
    id: 'ncsc-cloud-principles',
    code: 'NCSC Cloud',
    title: 'NCSC 14 Cloud Security Principles',
    publisher: 'NCSC',
    category: 'Testing, Cloud & Data Protection',
    summary:
      'Assessment criteria for cloud-hosted Defence workloads (including MODCloud Official-Sensitive and sovereign UK cloud deployments).',
    url: 'https://www.ncsc.gov.uk/collection/cloud/the-cloud-security-principles',
  },
  {
    id: 'ico-dpia',
    code: 'ICO DPIA',
    title: 'Data Protection Impact Assessments (DPIAs) Guidance',
    publisher: 'ICO',
    category: 'Testing, Cloud & Data Protection',
    summary:
      'Statutory UK GDPR guide and templates for documenting personal data flows, privacy risks, and mitigations in your DPIA submission.',
    url: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/data-protection-impact-assessments-dpias/',
  },
  {
    id: 'nist-oscal',
    code: 'NIST OSCAL 1.1.2',
    title: 'NIST Open Security Controls Assessment Language (OSCAL)',
    publisher: 'NIST',
    category: 'Cross-Domain & Standards',
    summary:
      'Machine-readable JSON specification used by Aegis CAAT to export sanitized, CDS-ready System Security Plans, Findings, and PoA&M packages.',
    url: 'https://pages.nist.gov/OSCAL/',
  },
  {
    id: 'govuk-service-manual-sec',
    code: 'GOV.UK Manual',
    title: 'GOV.UK Service Manual — Securing Your Information',
    publisher: 'GOV.UK / GDS',
    category: 'Cross-Domain & Standards',
    summary:
      'Step-by-step service team guidance on threat modelling, security testing, governance sign-off, and continuous risk management.',
    url: 'https://www.gov.uk/service-manual/technology/securing-your-information',
  },
];

export const SUBMISSION_DOCUMENT_GUIDE: SubmissionDocRequirement[] = [
  {
    docType: 'HLD / LLD',
    name: 'High-Level & Low-Level Architecture Design',
    whenRequired: 'Mandatory for all systems',
    whatToInclude:
      'Trust boundaries, network zones, data flows, identity/MFA design (MOD PKI / FIDO2), encryption standards, and hosting topology.',
    freshnessRule: 'Valid 12 months · Flagged ARCH_DRIFT_STALE immediately after any material architecture change.',
    guidanceLink: {
      label: 'NCSC Cyber Security Design Principles',
      url: 'https://www.ncsc.gov.uk/collection/cyber-security-design-principles',
      source: 'NCSC',
    },
  },
  {
    docType: 'ITHC',
    name: 'CHECK / CREST IT Health Check Report & Remediation Plan',
    whenRequired: 'Mandatory for all Pre-Live and Live systems',
    whatToInclude:
      'Full CHECK Team Leader scope, executive summary, CVSS findings table, and dated closure plan for Critical/High vulnerabilities.',
    freshnessRule: 'Valid 12 months max (JSP 604 §5.3) · Must be re-scoped after major interconnection or edge changes.',
    guidanceLink: {
      label: 'GOV.UK IT Health Check Supporting Guidance',
      url: 'https://www.gov.uk/government/publications/it-health-check-ithc-supporting-guidance/it-health-check-ithc-supporting-guidance',
      source: 'GOV.UK',
    },
  },
  {
    docType: 'DPIA',
    name: 'Data Protection Impact Assessment',
    whenRequired: 'Mandatory where personal or personnel data is processed',
    whatToInclude:
      'Lawful basis, data categories, retention periods, UK sovereignty hosting details, and DPO review sign-off.',
    freshnessRule: 'Annual review or upon change to data flows / processing purpose.',
    guidanceLink: {
      label: 'ICO DPIA Guidance & Templates',
      url: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/data-protection-impact-assessments-dpias/',
      source: 'ICO',
    },
  },
  {
    docType: 'DR_PLAN',
    name: 'Business Continuity & Disaster Recovery Plan',
    whenRequired: 'Mandatory for all operational capabilities',
    whatToInclude:
      'RTO/RPO targets, cryptographically immutable backup schedules, and evidence of a live restoration test within the past 90 days.',
    freshnessRule: 'Restoration test evidence required every 90 days (NCSC CAF D1.b).',
    guidanceLink: {
      label: 'NCSC Cyber Assessment Framework (Objective D)',
      url: 'https://www.ncsc.gov.uk/collection/cyber-assessment-framework',
      source: 'NCSC',
    },
  },
  {
    docType: 'SBOM',
    name: 'Software Bill of Materials (CycloneDX 1.6 / SPDX)',
    whenRequired: 'Required when DEVSECOPS_PIPELINE Smart Triage tag is active',
    whatToInclude:
      'Signed machine-readable inventory of third-party libraries, OS packages, container digests, and open CVE status per release.',
    freshnessRule: 'Regenerated per production release build (Def Stan 05-138 / ISN 2025/02).',
    guidanceLink: {
      label: 'Def Stan 05-138 Issue 4 (GOV.UK)',
      url: 'https://www.gov.uk/government/publications/cyber-security-for-defence-suppliers-def-stan-05-138-issue-4',
      source: 'GOV.UK',
    },
  },
  {
    docType: 'SAFETY_CASE',
    name: 'Cyber-Physical Safety / Airworthiness Case',
    whenRequired: 'Required for Tactical Edge, Platform OT, or Aviation capabilities',
    whatToInclude:
      'Safety-security hazard analysis demonstrating cyber compromise cannot defeat physical safety interlocks or airworthiness.',
    freshnessRule: 'Re-validated prior to every major hardware/firmware release.',
    guidanceLink: {
      label: 'MAA RA 5890 Cyber Airworthiness (GOV.UK)',
      url: 'https://www.gov.uk/government/publications/regulatory-article-ra-5890-cyber-security-for-airworthiness-and-air-safety-type-design-and-changes-repairs-to-type-design',
      source: 'GOV.UK',
    },
  },
  {
    docType: 'RBC / PoA&M',
    name: 'Time-Bound Risk Balance Case & Plan of Action',
    whenRequired: 'Required whenever residual risk, Critical CVEs, or CySOC discrepancies remain open',
    whatToInclude:
      'Plain-English operational rationale, documented compensating controls, named remediation owner, and explicit SRO expiry date.',
    freshnessRule: 'Strict expiry date set by SRO (typically 30–90 days); reverts to active alert if expired.',
    guidanceLink: {
      label: 'UK Government Secure by Design Collection',
      url: 'https://www.gov.uk/government/collections/secure-by-design',
      source: 'GOV.UK',
    },
  },
  {
    docType: 'SOA',
    name: 'Statement of Assurance (SoA) & OSCAL 1.1.2 Package',
    whenRequired: 'Generated for formal SRO sign-off and renewal gates',
    whatToInclude:
      'Assessor-verified posture summary across SbD-P1–P7, inherited platform attestations, active RBCs, and KMS-signed audit hash.',
    freshnessRule: 'Continuous monitoring with annual SRO renewal or upon major lifecycle gate.',
    guidanceLink: {
      label: 'NIST OSCAL 1.1.2 Specification',
      url: 'https://pages.nist.gov/OSCAL/',
      source: 'NIST',
    },
  },
];

export const HOW_TO_SUBMIT_STEPS: SubmissionStep[] = [
  {
    stepNumber: 1,
    title: 'Register your capability, inherit platform controls & run Smart Triage',
    summary:
      'Start on the Front Door page so Aegis CAAT trims irrelevant controls before you write a single word.',
    checklist: [
      'Select your Defence Service Domain (Army, Royal Navy, RAF, Cyber, or Space) and click "Register system".',
      'Link your Parent Programme / Hosting Platform (e.g. MODCloud Official-Sensitive) to auto-inherit verified controls as INHERITED_VERIFIED.',
      'Tick all applicable Architectural Smart Triage tags (such as DEVSECOPS_PIPELINE or TACTICAL_EDGE) to automatically mark non-applicable controls AUTO_NOT_APPLICABLE.',
      'Paste rough architecture or deployment notes so the Delivery Co-Pilot can pre-draft your capability profile.',
    ],
    appTarget: 'front-door',
    appActionLabel: 'Start registration on Front door',
    policyLinks: [
      {
        label: 'UK Government Secure by Design Collection',
        url: 'https://www.gov.uk/government/collections/secure-by-design',
        source: 'GOV.UK',
      },
      {
        label: 'NCSC 14 Cloud Security Principles',
        url: 'https://www.ncsc.gov.uk/collection/cloud/the-cloud-security-principles',
        source: 'NCSC',
      },
    ],
  },
  {
    stepNumber: 2,
    title: 'Complete the Capability Profile & confirm AI-drafted facts',
    summary:
      'Review the 12-field System Profile in the Facilitator Workspace and check classification hygiene.',
    checklist: [
      'Use Delivery Co-Pilot on the left pane to draft plain-English descriptions of boundaries, data flows, and users.',
      'Verify every AUTO-DRAFTED field and click "Confirm" — the Provenance Guard ensures confirmed facts can never be overwritten by AI.',
      'Ensure zero SECRET or TOP SECRET text is entered (Aegis CAAT is strictly OFFICIAL / OFFICIAL-SENSITIVE).',
    ],
    appTarget: 'workspace',
    appActionLabel: 'Open Facilitator workspace',
    policyLinks: [
      {
        label: 'Government Security Classifications Policy (GSCP)',
        url: 'https://www.gov.uk/government/publications/government-security-classifications/government-security-classifications-policy-html',
        source: 'GOV.UK',
      },
      {
        label: 'JSP 740 Acceptable Use Policy',
        url: 'https://www.gov.uk/government/publications/acceptable-use-policy-jsp-740',
        source: 'GOV.UK',
      },
    ],
  },
  {
    stepNumber: 3,
    title: 'Upload required assurance evidence & run the AI Pre-Submission Gap Check',
    summary:
      'Attach current, signed artefacts in the Evidence Documents tab and catch shortfalls weeks before Assessor review.',
    checklist: [
      'Upload every required document listed in the checklist (HLD/LLD, CHECK ITHC, DPIA, DR Plan, and CycloneDX SBOM where applicable).',
      'Check Dual Staleness badges: replace any document flagged EXPIRED or ARCH_DRIFT_STALE before submission.',
      'Click "Run AI Pre-Submission Gap Check" to get clause- and page-level gap findings and fix missing or contradictory sections.',
    ],
    appTarget: 'workspace',
    appActionLabel: 'Upload documents & run gap check',
    policyLinks: [
      {
        label: 'IT Health Check (ITHC) Supporting Guidance',
        url: 'https://www.gov.uk/government/publications/it-health-check-ithc-supporting-guidance/it-health-check-ithc-supporting-guidance',
        source: 'GOV.UK',
      },
      {
        label: 'NCSC CHECK Penetration Testing Scheme',
        url: 'https://www.ncsc.gov.uk/schemes/check/introduction',
        source: 'NCSC',
      },
      {
        label: 'ICO DPIA Guidance',
        url: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/accountability-and-governance/data-protection-impact-assessments-dpias/',
        source: 'ICO',
      },
    ],
  },
  {
    stepNumber: 4,
    title: 'Answer scoped controls, delegate specialist items & resolve CySOC alerts',
    summary:
      'Work through only the remaining non-inherited controls and link each claim to objective evidence.',
    checklist: [
      'Filter the 10-Domain Control list to unanswered or flagged controls and link uploaded documents to each answer.',
      'Delegate niche technical controls (e.g. cryptography, supply-chain SBOMs, or logging) directly to named SMEs.',
      'Inspect any red CySOC / Tenable telemetry contradictions: either remediate the live finding or prepare a time-bound Risk Balance Case (RBC) with compensating controls.',
    ],
    appTarget: 'workspace',
    appActionLabel: 'Review scoped controls',
    policyLinks: [
      {
        label: 'NCSC Cyber Assessment Framework (CAF)',
        url: 'https://www.ncsc.gov.uk/collection/cyber-assessment-framework',
        source: 'NCSC',
      },
      {
        label: 'Def Stan 05-138 Issue 4 (Defence Suppliers)',
        url: 'https://www.gov.uk/government/publications/cyber-security-for-defence-suppliers-def-stan-05-138-issue-4',
        source: 'GOV.UK',
      },
    ],
  },
  {
    stepNumber: 5,
    title: 'Submit frozen snapshot, close 1LA/2LA Remediation Pack & obtain SRO sign-off',
    summary:
      'Freeze an immutable revision for independent 1LA/2LA audit, resolve any dispatched tasks, and record SRO sign-off.',
    checklist: [
      'Click "Submit for 1LA/2LA Assessment" to freeze an immutable Submission Snapshot (your workspace remains free for revision N+1 drafting).',
      '1LA/2LA Assessors verify evidence in the Assessor Workbench and dispatch any remaining gaps straight into your Remediation Inbox.',
      'Once verified (or governed by a time-bound RBC), the SRO signs the Statement of Assurance (SoA) in the Executive Portfolio — recorded in the SHA-256 hash-chained audit ledger.',
      'If promoting to a higher classification domain, export the sanitized NIST OSCAL 1.1.2 package from the top bar.',
    ],
    appTarget: 'assessor',
    appActionLabel: 'Inspect Assessor workbench',
    policyLinks: [
      {
        label: 'GOV.UK Service Manual — Securing Your Information',
        url: 'https://www.gov.uk/service-manual/technology/securing-your-information',
        source: 'GOV.UK',
      },
      {
        label: 'NIST OSCAL 1.1.2 Specification',
        url: 'https://pages.nist.gov/OSCAL/',
        source: 'NIST',
      },
    ],
  },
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
    id: 'faq-how-to-fill-submission',
    category: 'How to Submit',
    question: 'How do I fill in and submit a complete assurance dossier step by step?',
    answer:
      'Follow the 5-step walkthrough above: (1) Register your system from the Front Door, attach any Parent Programme for automatic control inheritance, and tick your Architectural Smart Triage tags; (2) Complete and confirm all 12 Capability Profile fields in the Facilitator Workspace; (3) Upload your core evidence documents (HLD/LLD, CHECK ITHC, DPIA, DR Plan, and SBOM if DevSecOps) and run the AI Pre-Submission Gap Check; (4) Complete remaining non-inherited controls, delegate specialist items to SMEs, and address any red CySOC telemetry discrepancies; (5) Click "Submit for 1LA/2LA Assessment" to freeze an immutable snapshot for Assessor review and SRO Statement of Assurance sign-off.',
    policyLinks: [
      {
        label: 'UK Government Secure by Design Collection',
        url: 'https://www.gov.uk/government/collections/secure-by-design',
        source: 'GOV.UK',
      },
      {
        label: 'GOV.UK Service Manual — Securing Your Information',
        url: 'https://www.gov.uk/service-manual/technology/securing-your-information',
        source: 'GOV.UK',
      },
    ],
    relatedAction: { label: 'Open Facilitator workspace', target: 'workspace' },
  },
  {
    id: 'faq-required-documents-policies',
    category: 'How to Submit',
    question: 'Which mandatory documents and UK MOD policies apply to my assurance submission?',
    answer:
      'Every UK MOD capability is governed by JSP 440 Leaflet 5C (Secure by Design), JSP 604 (Defence Networks Governance), Government Security Classifications Policy, and NCSC CAF. Supplier-built capabilities also align with Def Stan 05-138 Issue 4 and the MOD Cyber Security Model (plus MAA RA 5890 for aviation). At minimum, your Evidence Vault should include a current HLD/LLD, a CHECK/CREST IT Health Check (< 12 months old), a DPIA where personal data is handled, a Disaster Recovery Plan with 90-day restore test evidence, a CycloneDX SBOM for DevSecOps pipelines, and a signed Risk Balance Case for any residual risks.',
    policyLinks: [
      {
        label: 'Def Stan 05-138 Issue 4 (Defence Suppliers)',
        url: 'https://www.gov.uk/government/publications/cyber-security-for-defence-suppliers-def-stan-05-138-issue-4',
        source: 'GOV.UK',
      },
      {
        label: 'IT Health Check (ITHC) Supporting Guidance',
        url: 'https://www.gov.uk/government/publications/it-health-check-ithc-supporting-guidance/it-health-check-ithc-supporting-guidance',
        source: 'GOV.UK',
      },
      {
        label: 'NCSC Cyber Assessment Framework (CAF)',
        url: 'https://www.ncsc.gov.uk/collection/cyber-assessment-framework',
        source: 'NCSC',
      },
    ],
    relatedAction: { label: 'Check evidence documents in workspace', target: 'workspace' },
  },
  {
    id: 'faq-pass-first-time',
    category: 'How to Submit',
    question: 'What makes a submission pass 1LA / 2LA Assessor review on the first attempt?',
    answer:
      'First-time approvals share four habits: (1) Every claimed COMPLIANT control cites a specific uploaded document page or section rather than generic prose; (2) Zero EXPIRED or ARCH_DRIFT_STALE documents remain in the vault; (3) The Delivery Team runs the AI Pre-Submission Gap Check to spot contradictions against live CySOC/Tenable alerts before freezing the snapshot; and (4) Any Critical CVE or unmitigated legacy gap is transparently paired with a draft time-bound Risk Balance Case naming compensating controls and a closure date.',
    policyLinks: [
      {
        label: 'MOD Secure by Design Problem Book (Dstl)',
        url: 'https://www.gov.uk/government/publications/secure-by-design-problem-book',
        source: 'GOV.UK',
      },
      {
        label: 'NCSC Cyber Security Design Principles',
        url: 'https://www.ncsc.gov.uk/collection/cyber-security-design-principles',
        source: 'NCSC',
      },
    ],
    relatedAction: { label: 'View Assessor workbench', target: 'assessor' },
  },
  {
    id: 'faq-register-system',
    category: 'Getting Started',
    question: 'How do I register a new capability or system without filling in 108 blank controls?',
    answer:
      'Select your Defence Service Domain on the Front Door page and click "Register system". Choose an existing Parent Programme (for example MODCloud Official-Sensitive or Type 26 Fleet Infrastructure) to automatically inherit verified platform controls, then tick the Architectural Smart Triage tags that match your design. Aegis CAAT automatically marks irrelevant controls as AUTO_NOT_APPLICABLE and opens the Facilitator Workspace ready for AI-assisted drafting.',
    policyLinks: [
      {
        label: 'UK Government Secure by Design Collection',
        url: 'https://www.gov.uk/government/collections/secure-by-design',
        source: 'GOV.UK',
      },
    ],
    relatedAction: { label: 'Go to Front door registration', target: 'front-door' },
  },
  {
    id: 'faq-programme-inheritance',
    category: 'Controls & Evidence',
    question: 'How does Programme Inheritance work when my team runs multiple systems?',
    answer:
      'When systems share a parent hosting platform or programme with an active Statement of Assurance, common infrastructure controls (physical security, sovereign cloud boundaries, baseline IAM, and logging) inherit automatically as INHERITED_VERIFIED. You only answer and upload evidence for controls unique to your application layer. If the parent programme SoA expires, inherited controls automatically flip to INHERITED_STALE so nothing slips past unnoticed.',
    policyLinks: [
      {
        label: 'NCSC 14 Cloud Security Principles',
        url: 'https://www.ncsc.gov.uk/collection/cloud/the-cloud-security-principles',
        source: 'NCSC',
      },
    ],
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
    policyLinks: [
      {
        label: 'UK Government Secure by Design Collection',
        url: 'https://www.gov.uk/government/collections/secure-by-design',
        source: 'GOV.UK',
      },
    ],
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
    policyLinks: [
      {
        label: 'IT Health Check (ITHC) Supporting Guidance',
        url: 'https://www.gov.uk/government/publications/it-health-check-ithc-supporting-guidance/it-health-check-ithc-supporting-guidance',
        source: 'GOV.UK',
      },
      {
        label: 'NCSC CHECK Penetration Testing Scheme',
        url: 'https://www.ncsc.gov.uk/schemes/check/introduction',
        source: 'NCSC',
      },
    ],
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
    policyLinks: [
      {
        label: 'Government Security Classifications Policy (GSCP)',
        url: 'https://www.gov.uk/government/publications/government-security-classifications/government-security-classifications-policy-html',
        source: 'GOV.UK',
      },
      {
        label: 'NIST OSCAL 1.1.2 Specification',
        url: 'https://pages.nist.gov/OSCAL/',
        source: 'NIST',
      },
    ],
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
      'Aegis CAAT follows a Docs-as-Code workflow in Git. Every architectural evolution (v1.1.0 GOV.UK Design System, v1.2.0 TLB Spider Diagrams, v1.4.0 Front Door Glossary & FAQ, and v1.5.0 Policy Links & Submission Guide) is captured in docs/SYSTEM_DESIGN.md alongside an immutable Architecture Decision Record (ADR) and a semantic release tag (sdd-v1.x.y).',
  },
];
