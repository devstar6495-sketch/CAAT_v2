import { useEffect, useState } from 'react';
import { AlertOctagon, Check, CheckCircle2, Copy, Download, FileCode2, ShieldCheck, X } from 'lucide-react';
import { api } from '../services/api';

interface OscalModalProps {
  systemId: string;
  systemName: string;
  onClose: () => void;
}

export function OscalModal({ systemId, systemName, onClose }: OscalModalProps) {
  const [injectFreeText, setInjectFreeText] = useState(false);
  const [injectBinary, setInjectBinary] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [data, setData] = useState<{
    payload: Record<string, unknown>;
    validation: { valid: boolean; verdict: string; violations: Array<{ stage: string; field: string; reason: string }> };
    stripped_local_notes_preview: Array<{ control_id: string; note: string }>;
  } | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .exportOscal(systemId, { injectFreeText, injectBinary })
      .then(setData)
      .finally(() => setLoading(false));
  }, [systemId, injectFreeText, injectBinary]);

  const jsonText = data ? JSON.stringify(data.payload, null, 2) : '';

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${systemId.toLowerCase()}-oscal-1.1.2.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b0c0c]/75 flex items-center justify-center p-4">
      <div className="bg-white border-2 border-[#0b0c0c] max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="bg-[#0b0c0c] text-white px-6 py-4 border-b-4 border-[#1d70b8] flex items-center justify-between">
          <div>
            <div className="font-mono text-xs text-[#b1b4b6] flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5" />
              NIST OSCAL 1.1.2 CROSS-DOMAIN EXPORT HOOK · FUTURE SECRET CDS PROMOTION
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">{systemName}</h2>
          </div>
          <button type="button" onClick={onClose} className="text-white hover:text-[#ffdd00]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#f3f2f1] border border-[#b1b4b6]">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#0b0c0c]">
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={injectFreeText}
                  onChange={(e) => setInjectFreeText(e.target.checked)}
                  className="w-4 h-4 accent-[#0b0c0c]"
                />
                <span>Simulate free-text leak (1LA working note)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={injectBinary}
                  onChange={(e) => setInjectBinary(e.target.checked)}
                  className="w-4 h-4 accent-[#0b0c0c]"
                />
                <span>Simulate raw PDF binary attachment</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleCopy} disabled={!data} className="govuk-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                {copied ? <Check className="w-3.5 h-3.5 text-[#00703c]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!data || !data.validation.valid}
                className="govuk-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                Export signed bundle
              </button>
            </div>
          </div>

          {data && (
            <div
              className={`govuk-inset flex items-start gap-3 ${
                data.validation.valid ? 'govuk-inset--green' : 'govuk-inset--red'
              }`}
            >
              {data.validation.valid ? (
                <CheckCircle2 className="w-5 h-5 text-[#00703c] shrink-0 mt-0.5" />
              ) : (
                <AlertOctagon className="w-5 h-5 text-[#d4351c] shrink-0 mt-0.5" />
              )}
              <div className="text-xs text-[#0b0c0c] space-y-1">
                <div className="font-mono font-bold">
                  CDS PRE-FLIGHT VERDICT: {data.validation.verdict}
                </div>
                {data.validation.valid ? (
                  <div>
                    Strict allow-list passed · All internal working notes stripped · Ed25519 + STANAG 4774/4778 envelope signed.
                  </div>
                ) : (
                  <ul className="list-disc pl-4 space-y-0.5">
                    {data.validation.violations.map((v, i) => (
                      <li key={i}>
                        <code className="font-mono font-bold">{v.field}</code> ({v.stage}): {v.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {data && data.stripped_local_notes_preview.length > 0 && (
            <div className="p-3 bg-[#f3f2f1] border border-[#b1b4b6] text-xs space-y-1">
              <div className="font-mono text-[11px] font-bold text-[#005a30] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                STRIPPED INTERNAL WORKING NOTES (KEPT IN OFFICIAL DB ONLY — NEVER EXPORTED):
              </div>
              {data.stripped_local_notes_preview.map((n) => (
                <div key={n.control_id} className="font-mono text-[11px] text-[#505a5f] truncate">
                  [{n.control_id}] {n.note}
                </div>
              ))}
            </div>
          )}

          <pre className="p-4 bg-[#f3f2f1] text-[#0b0c0c] border-2 border-[#0b0c0c] font-mono text-[11px] overflow-x-auto max-h-[360px] leading-relaxed">
            {loading ? 'Compiling and signing NIST OSCAL 1.1.2 assessment-results...' : jsonText}
          </pre>
        </div>
      </div>
    </div>
  );
}
