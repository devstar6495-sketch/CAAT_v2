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
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="cmd-grid-bg px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5" />
              NIST OSCAL 1.1.2 Cross-Domain Export Hook · Future SECRET CDS Promotion
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">{systemName}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Quarantine Simulator Controls (supports BOTH free-text and binary PDF violation tests) */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={injectFreeText}
                  onChange={(e) => setInjectFreeText(e.target.checked)}
                  className="rounded border-slate-400"
                />
                <span>Simulate Free-Text Leak (1LA Working Note)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={injectBinary}
                  onChange={(e) => setInjectBinary(e.target.checked)}
                  className="rounded border-slate-400"
                />
                <span>Simulate Raw PDF Binary Attachment</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!data}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!data || !data.validation.valid}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                Export Signed Bundle
              </button>
            </div>
          </div>

          {/* Step D Pre-Flight Verdict */}
          {data && (
            <div
              className={`p-3.5 rounded-lg border flex items-start gap-3 ${
                data.validation.valid
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-500/10 border-rose-500/40 text-rose-800 dark:text-rose-200'
              }`}
            >
              {data.validation.valid ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <AlertOctagon className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-1">
                <div className="font-mono font-semibold">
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
                        <code className="font-mono">{v.field}</code> ({v.stage}): {v.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Preview of Stripped Local Working Notes */}
          {data && data.stripped_local_notes_preview.length > 0 && (
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs">
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                STRIPPED INTERNAL WORKING NOTES (KEPT IN OFFICIAL DB ONLY — NEVER EXPORTED):
              </div>
              {data.stripped_local_notes_preview.map((n) => (
                <div key={n.control_id} className="font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate">
                  [{n.control_id}] {n.note}
                </div>
              ))}
            </div>
          )}

          {/* Live OSCAL JSON Preview */}
          <pre className="p-4 rounded-lg bg-slate-950 text-slate-200 border border-slate-800 font-mono text-[11px] overflow-x-auto max-h-[360px] leading-relaxed">
            {loading ? 'Compiling & signing NIST OSCAL 1.1.2 assessment-results...' : jsonText}
          </pre>
        </div>
      </div>
    </div>
  );
}
