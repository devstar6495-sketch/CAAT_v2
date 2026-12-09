import { useState } from 'react';
import { AlertTriangle, Check, Layers, SlidersHorizontal, X } from 'lucide-react';
import type { Programme, ScopingTagDef, SystemRecord } from '../types/aegis';

interface SmartTriageModalProps {
  system: SystemRecord;
  scopingTags: ScopingTagDef[];
  programmes: Programme[];
  onClose: () => void;
  onSave: (scopingTags: string[], programmeId: string | null) => Promise<void>;
}

export function SmartTriageModal({
  system,
  scopingTags,
  programmes,
  onClose,
  onSave,
}: SmartTriageModalProps) {
  const [selectedTags, setSelectedTags] = useState<string[]>(system.scoping_tags);
  const [programmeId, setProgrammeId] = useState<string>(system.programme_id ?? '');
  const [saving, setSaving] = useState(false);

  const toggleTag = (tagId: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(selectedTags, programmeId || null);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="cmd-grid-bg px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Smart Architectural Triage &amp; Programme Inheritance
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">
              {system.name} <span className="font-mono text-xs text-slate-400">({system.code})</span>
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Programme Inheritance Selector */}
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
            <label className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
              <Layers className="w-3.5 h-3.5 text-emerald-500" />
              Parent Programme / Hosting Platform (Control &amp; Document Inheritance)
            </label>
            <select
              value={programmeId}
              onChange={(e) => setProgrammeId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="">Standalone System (No Parent Inheritance)</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code}) — Inherits {p.inheritable_control_ids.length} Verified Controls · SoA {p.soa_status}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              Linking an accredited Parent Programme automatically satisfies shared landing-zone controls so multi-system teams never re-answer them.
            </p>
          </div>

          {/* 6 Architectural Scoping Tags */}
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2.5">
              Active Architectural Scoping Tags ({selectedTags.length} selected)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {scopingTags.map((tag) => {
                const active = selectedTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    className={`text-left p-3.5 rounded-lg border transition-colors ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/10 dark:bg-emerald-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 hover:border-slate-400 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">{tag.label}</span>
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded inline-flex items-center gap-1 ${
                          active
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {active ? 'ACTIVE' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{tag.description}</p>
                    <div className="font-mono text-[11px] text-amber-700 dark:text-amber-300 mt-2">{tag.trim_summary}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
            <span>
              <strong>Architecture-Drift Staleness Rule:</strong> Changing architectural tags updates the system topology timestamp and automatically flags older HLD, LLD, or ITHC artefacts as <code className="font-mono">ARCH_DRIFT_STALE</code> for re-review.
            </span>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Recalculating Baseline...' : 'Apply Scoping & Inheritance'}
          </button>
        </div>
      </div>
    </div>
  );
}
