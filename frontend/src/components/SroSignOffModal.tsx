import { useState } from 'react';
import { Award, ShieldCheck, X } from 'lucide-react';
import type { SystemWithMetrics, TelemetryAlert } from '../types/aegis';

interface SroSignOffModalProps {
  item: SystemWithMetrics;
  telemetryAlerts: TelemetryAlert[];
  canSign: boolean;
  onClose: () => void;
  onSignSoa: (body: { system_id: string; status: 'VALID' | 'RISK_ACCEPTED' | 'ESCALATED'; valid_months: number; rationale: string }) => Promise<void>;
  onCreateRbc: (body: {
    system_id: string;
    control_id: string;
    case_type: 'RBC';
    title: string;
    rationale: string;
    compensating_controls: string;
    severity: string;
    owner_name: string;
    due_days: number;
    waives_telemetry_id?: string | null;
    approve_immediately: boolean;
  }) => Promise<void>;
}

export function SroSignOffModal({
  item,
  telemetryAlerts,
  canSign,
  onClose,
  onSignSoa,
  onCreateRbc,
}: SroSignOffModalProps) {
  const [mode, setMode] = useState<'SOA' | 'RBC'>('SOA');
  const [soaStatus, setSoaStatus] = useState<'VALID' | 'RISK_ACCEPTED' | 'ESCALATED'>('RISK_ACCEPTED');
  const [validMonths, setValidMonths] = useState(12);
  const [rationale, setRationale] = useState(
    `SRO governance sign-off for ${item.system.name} (${item.system.code}) at ${item.metrics.verified_effective_pct}% Verified Posture (SbD Maturity ${item.metrics.overall_sbd_maturity}/5.0), subject to continuous CySOC telemetry monitoring.`
  );

  const activeAlerts = telemetryAlerts.filter((a) => a.system_id === item.system.id && a.status === 'ACTIVE');
  const [selectedAlertId, setSelectedAlertId] = useState<string>(activeAlerts[0]?.id ?? '');
  const selectedAlert = activeAlerts.find((a) => a.id === selectedAlertId);
  const [rbcControlId, setRbcControlId] = useState(selectedAlert?.control_id ?? 'Q3.4');
  const [rbcTitle, setRbcTitle] = useState(
    selectedAlert ? `Time-Bound RBC: ${selectedAlert.finding_title}` : `Time-Bound Risk Balance Case — ${item.system.code}`
  );
  const [compensating, setCompensating] = useState(
    'MOD bastion IP allow-listing enforced + 24/7 CySOC EDR immediate host isolation authority active.'
  );
  const [dueDays, setDueDays] = useState(60);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setBusy(true);
    try {
      if (mode === 'SOA') {
        await onSignSoa({
          system_id: item.system.id,
          status: soaStatus,
          valid_months: validMonths,
          rationale,
        });
      } else {
        await onCreateRbc({
          system_id: item.system.id,
          control_id: selectedAlert?.control_id || rbcControlId,
          case_type: 'RBC',
          title: rbcTitle,
          rationale,
          compensating_controls: compensating,
          severity: selectedAlert?.severity || 'HIGH',
          owner_name: item.delivery_lead_name,
          due_days: dueDays,
          waives_telemetry_id: selectedAlert?.id || null,
          approve_immediately: true,
        });
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0c0c]/75 flex items-center justify-center p-4">
      <div className="bg-white border-2 border-[#0b0c0c] max-w-2xl w-full overflow-hidden shadow-2xl">
        <div className="bg-[#0b0c0c] text-white px-6 py-4 border-b-4 border-[#1d70b8] flex items-center justify-between">
          <div>
            <div className="font-mono text-xs text-[#b1b4b6] flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              SRO GOVERNANCE AUTHORITY · KMS-SIGNED AUDIT LEDGER
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">
              {item.system.name} <span className="font-mono text-xs text-[#b1b4b6]">({item.system.code})</span>
            </h2>
          </div>
          <button type="button" onClick={onClose} className="text-white hover:text-[#ffdd00]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {!canSign && (
            <div className="govuk-inset govuk-inset--yellow text-xs text-[#0b0c0c]">
              Switch persona to an <strong>SRO</strong> (e.g., Brig H. Sterling) or <strong>ADMIN</strong> to execute formal cryptographic sign-off.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('SOA')}
              className={`p-3 border-2 text-left transition-colors ${
                mode === 'SOA'
                  ? 'border-[#1d70b8] bg-[#f4f8fb]'
                  : 'border-[#b1b4b6] bg-white hover:bg-[#f3f2f1]'
              }`}
            >
              <div className="font-bold text-sm text-[#0b0c0c]">Statement of Assurance (SoA)</div>
              <div className="text-xs text-[#505a5f] mt-0.5">Issue, renew, accept risk, or escalate capability SoA</div>
            </button>
            <button
              type="button"
              onClick={() => setMode('RBC')}
              className={`p-3 border-2 text-left transition-colors ${
                mode === 'RBC'
                  ? 'border-[#00703c] bg-[#f0f8f4]'
                  : 'border-[#b1b4b6] bg-white hover:bg-[#f3f2f1]'
              }`}
            >
              <div className="font-bold text-sm text-[#0b0c0c]">Time-bound Risk Balance Case</div>
              <div className="text-xs text-[#505a5f] mt-0.5">Waive telemetry discrepancy with compensating controls</div>
            </button>
          </div>

          {mode === 'SOA' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0b0c0c] mb-1">Governance decision</label>
                <select
                  value={soaStatus}
                  onChange={(e) => setSoaStatus(e.target.value as 'VALID' | 'RISK_ACCEPTED' | 'ESCALATED')}
                  className="govuk-input w-full px-3 py-2 text-sm"
                >
                  <option value="VALID">Issue / Renew Valid SoA</option>
                  <option value="RISK_ACCEPTED">Conditional SoA (Residual Risk Accepted)</option>
                  <option value="ESCALATED">Escalate Assurance Gap</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0b0c0c] mb-1">Validity window</label>
                <select
                  value={validMonths}
                  onChange={(e) => setValidMonths(Number(e.target.value))}
                  className="govuk-input w-full px-3 py-2 text-sm"
                >
                  <option value={3}>3 Months (Short Conditional)</option>
                  <option value={6}>6 Months (Interim)</option>
                  <option value={12}>12 Months (Full Annual SoA)</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {activeAlerts.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-[#0b0c0c] mb-1">
                    Waive active telemetry contradiction (time-bound)
                  </label>
                  <select
                    value={selectedAlertId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setSelectedAlertId(id);
                      const a = activeAlerts.find((x) => x.id === id);
                      if (a) {
                        setRbcControlId(a.control_id);
                        setRbcTitle(`Time-Bound RBC: ${a.finding_title}`);
                      }
                    }}
                    className="govuk-input w-full px-3 py-2 text-sm"
                  >
                    {activeAlerts.map((a) => (
                      <option key={a.id} value={a.id}>
                        [{a.id} · {a.control_id}] {a.finding_title} ({a.observed_value})
                      </option>
                    ))}
                    <option value="">General Control RBC (No telemetry alert linked)</option>
                  </select>
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-[#0b0c0c] mb-1">RBC title</label>
                  <input value={rbcTitle} onChange={(e) => setRbcTitle(e.target.value)} className="govuk-input w-full px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0b0c0c] mb-1">Expiry (days)</label>
                  <input
                    type="number"
                    min={14}
                    max={180}
                    value={dueDays}
                    onChange={(e) => setDueDays(Number(e.target.value))}
                    className="govuk-input w-full px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0b0c0c] mb-1">Compensating controls</label>
                <input
                  value={compensating}
                  onChange={(e) => setCompensating(e.target.value)}
                  className="govuk-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#0b0c0c] mb-1">SRO governance rationale</label>
            <textarea
              rows={3}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              className="govuk-input w-full px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[#b1b4b6] bg-[#f3f2f1] flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="govuk-btn-secondary px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSign || busy || !rationale.trim()}
            onClick={handleSubmit}
            className="govuk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm disabled:opacity-40"
          >
            <ShieldCheck className="w-4 h-4" />
            {busy ? 'Signing ledger...' : mode === 'SOA' ? 'Sign and record SoA' : 'Approve time-bound RBC'}
          </button>
        </div>
      </div>
    </div>
  );
}
