import type { BranchId } from '../types/aegis';

export interface BranchVisualConfig {
  id: BranchId;
  label: string;
  shortLabel: string;
  authority: string;
  gateLabel: string;
  image: string;
  accentBg: string;
  accentText: string;
  accentRing: string;
  bentoSpan: string;
  description: string;
}

export const BRANCH_CONFIGS: Record<BranchId, BranchVisualConfig> = {
  ARMY: {
    id: 'ARMY',
    label: 'British Army',
    shortLabel: 'Land',
    authority: 'Land Capability Safety & Field Army Cyber',
    gateLabel: 'Field Deployment Readiness Gate',
    image: '/assets/images/branch_army_land_1796731435668.jpg',
    accentBg: 'bg-emerald-900 hover:bg-emerald-800 dark:bg-emerald-700 dark:hover:bg-emerald-600',
    accentText: 'text-emerald-700 dark:text-emerald-400',
    accentRing: 'ring-emerald-500/30',
    bentoSpan: 'lg:col-span-2',
    description: 'Tactical CIS, Bowman OS logistics, autonomous ground platforms, and forward-deployed DDIL edge systems.',
  },
  NAVY: {
    id: 'NAVY',
    label: 'Royal Navy',
    shortLabel: 'Sea',
    authority: 'Fleet Cyber Assurance & Naval Authority',
    gateLabel: 'Fleet Operational Readiness Gate',
    image: '/assets/images/branch_navy_maritime_1796731435140.jpg',
    accentBg: 'bg-sky-900 hover:bg-sky-800 dark:bg-sky-700 dark:hover:bg-sky-600',
    accentText: 'text-sky-700 dark:text-sky-400',
    accentRing: 'ring-sky-500/30',
    bentoSpan: 'lg:col-span-2',
    description: 'Maritime fleet twins, afloat logistics portals, unidirectional OT machinery gateways, and harbour autonomy.',
  },
  RAF: {
    id: 'RAF',
    label: 'Royal Air Force',
    shortLabel: 'Air',
    authority: 'RAF Air Command & Airworthiness Assurance',
    gateLabel: 'Release to Service (RTS) Gate',
    image: '/assets/images/branch_raf_aviation_1796731435121.jpg',
    accentBg: 'bg-indigo-950 hover:bg-indigo-900 dark:bg-indigo-600 dark:hover:bg-indigo-500',
    accentText: 'text-indigo-700 dark:text-indigo-400',
    accentRing: 'ring-indigo-500/30',
    bentoSpan: 'lg:col-span-2',
    description: 'Airborne mission planning enclaves, airgapped crypto loaders, hardware cross-domain diodes, and battlespace ISR.',
  },
  CYBER: {
    id: 'CYBER',
    label: 'Cyber & Specialist Ops',
    shortLabel: 'Cyber',
    authority: 'UKStratCom CySOC & CyDR / CySAAS',
    gateLabel: 'Authority to Operate (cATO) Gate',
    image: '/assets/images/branch_cyber_ops_1796731977900.jpg',
    accentBg: 'bg-teal-900 hover:bg-teal-800 dark:bg-teal-700 dark:hover:bg-teal-600',
    accentText: 'text-teal-700 dark:text-teal-400',
    accentRing: 'ring-teal-500/30',
    bentoSpan: 'lg:col-span-3',
    description: 'Federated SIEM/EDR brokers, cross-domain content guards, MODCloud landing zones, and continuous telemetry.',
  },
  SPACE: {
    id: 'SPACE',
    label: 'UK Space Command',
    shortLabel: 'Space',
    authority: 'Space Operations & Sovereign Ground Segment',
    gateLabel: 'Orbital & Ground Segment Gate',
    image: '/assets/images/branch_space_orbital_1796731979123.jpg',
    accentBg: 'bg-amber-800 hover:bg-amber-700 dark:bg-amber-700 dark:hover:bg-amber-600',
    accentText: 'text-amber-700 dark:text-amber-400',
    accentRing: 'ring-amber-500/30',
    bentoSpan: 'lg:col-span-3',
    description: 'Skynet ground telemetry hubs, sovereign TT&C enclaves, dual-person crypto fill, and SATCOM links.',
  },
};

export const BRANCH_ORDER: BranchId[] = ['ARMY', 'NAVY', 'RAF', 'CYBER', 'SPACE'];

export const PROFILE_SECTIONS: Array<{
  title: string;
  fields: Array<{ key: string; label: string; placeholder: string }>;
}> = [
  {
    title: '1. Identity & Operational Context',
    fields: [
      { key: 'capability_name', label: 'Capability Name', placeholder: 'e.g., Bowman OS Field Logistics Portal' },
      { key: 'sponsoring_unit', label: 'Sponsoring Unit / Delivery Team', placeholder: 'e.g., Field Army CIS & DE&S Support' },
      { key: 'operational_purpose', label: 'Operational Purpose', placeholder: 'Mission outcome and operational users served...' },
      { key: 'platform_environment', label: 'Platform & Hosting Environment', placeholder: 'MODCloud OS LZ, Tactical Edge, Airgapped enclave...' },
    ],
  },
  {
    title: '2. Autonomy & Human Accountability',
    fields: [
      { key: 'autonomy_level', label: 'Autonomy & AI Envelope', placeholder: 'Advisory vs automated workflows & decision bounds...' },
      { key: 'human_oversight', label: 'Human Oversight & Override', placeholder: 'Named watchkeeper/commander sign-off and revert controls...' },
    ],
  },
  {
    title: '3. Data, Edge & Security Boundary',
    fields: [
      { key: 'data_classification', label: 'Classification & Handling Caveats', placeholder: 'OFFICIAL-SENSITIVE // UK EYES ONLY...' },
      { key: 'ddil_and_edge_notes', label: 'DDIL, Tactical Edge & Interconnections', placeholder: 'Offline cache TTL, store-and-forward logs, diodes...' },
    ],
  },
  {
    title: '4. Verification, Cyber & Through-Life Ops',
    fields: [
      { key: 'safety_and_hazard_controls', label: 'Safety & Hazard Controls', placeholder: 'Fail-safe mechanisms, hazard checks, abort latches...' },
      { key: 'cyber_and_telemetry_controls', label: 'Cyber & CySOC Telemetry Controls', placeholder: 'PKI MFA, Tenable 14d SLA, SIEM ingestion, SBOMs...' },
      { key: 'test_and_evaluation_plan', label: 'ITHC / V&V Test Plan', placeholder: 'Annual CHECK/CREST ITHC dates and trial scope...' },
      { key: 'monitoring_and_review_cadence', label: 'Monitoring & Through-Life Cadence', placeholder: 'Quarterly reviews, cATO feeds, decommissioning...' },
    ],
  },
];
