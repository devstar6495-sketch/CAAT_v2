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
    accentBg: 'bg-[#00703c] hover:bg-[#005a30]',
    accentText: 'text-[#00703c]',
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
    accentBg: 'bg-[#1d70b8] hover:bg-[#003078]',
    accentText: 'text-[#1d70b8]',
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
    accentBg: 'bg-[#003078] hover:bg-[#0b0c0c]',
    accentText: 'text-[#003078]',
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
    accentBg: 'bg-[#005a30] hover:bg-[#002d18]',
    accentText: 'text-[#005a30]',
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
    accentBg: 'bg-[#4c2c92] hover:bg-[#3d2375]',
    accentText: 'text-[#4c2c92]',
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
    title: '1. Identity and operational context',
    fields: [
      { key: 'capability_name', label: 'Capability name', placeholder: 'e.g., Bowman OS Field Logistics Portal' },
      { key: 'sponsoring_unit', label: 'Sponsoring unit or delivery team', placeholder: 'e.g., Field Army CIS & DE&S Support' },
      { key: 'operational_purpose', label: 'Operational purpose', placeholder: 'Mission outcome and operational users served...' },
      { key: 'platform_environment', label: 'Platform and hosting environment', placeholder: 'MODCloud OS LZ, Tactical Edge, Airgapped enclave...' },
    ],
  },
  {
    title: '2. Autonomy and human accountability',
    fields: [
      { key: 'autonomy_level', label: 'Autonomy and AI envelope', placeholder: 'Advisory vs automated workflows & decision bounds...' },
      { key: 'human_oversight', label: 'Human oversight and override', placeholder: 'Named watchkeeper/commander sign-off and revert controls...' },
    ],
  },
  {
    title: '3. Data, edge and security boundary',
    fields: [
      { key: 'data_classification', label: 'Classification and handling caveats', placeholder: 'OFFICIAL-SENSITIVE // UK EYES ONLY...' },
      { key: 'ddil_and_edge_notes', label: 'DDIL, tactical edge and interconnections', placeholder: 'Offline cache TTL, store-and-forward logs, diodes...' },
    ],
  },
  {
    title: '4. Verification, cyber and through-life operations',
    fields: [
      { key: 'safety_and_hazard_controls', label: 'Safety and hazard controls', placeholder: 'Fail-safe mechanisms, hazard checks, abort latches...' },
      { key: 'cyber_and_telemetry_controls', label: 'Cyber and CySOC telemetry controls', placeholder: 'PKI MFA, Tenable 14d SLA, SIEM ingestion, SBOMs...' },
      { key: 'test_and_evaluation_plan', label: 'ITHC and V&V test plan', placeholder: 'Annual CHECK/CREST ITHC dates and trial scope...' },
      { key: 'monitoring_and_review_cadence', label: 'Monitoring and through-life cadence', placeholder: 'Quarterly reviews, cATO feeds, decommissioning...' },
    ],
  },
];
