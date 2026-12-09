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
    <div className="fixed inset-0 z-50 bg-[#0b0c0c]/75 flex items-center justify-center p-4">
      <div className="bg-white border-2 border-[#0b0c0c] max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="bg-[#0b0c0c] text-white px-6 py-4 border-b-4 border-[#1d70b8] flex items-center justify-between">
          <div>
            <div className="font-mono text-xs text-[#b1b4b6] flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              SMART ARCHITECTURAL TRIAGE &amp; PROGRAMME INHERITANCE
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">
              {system.name} <span className="font-mono text-xs text-[#b1b4b6]">({system.code})</span>
            </h2>
          </div>
          <button type="button" onClick={onClose} className="text-white hover:text-[#ffdd00]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="p-4 bg-[#f3f2f1] border border-[#b1b4b6]">
            <label className="flex items-center gap-2 text-sm font-bold text-[#0b0c0c] mb-1.5">
              <Layers className="w-4 h-4 text-[#00703c]" />
              Parent programme or hosting platform (control &amp; document inheritance)
            </label>
            <select
              value={programmeId}
              onChange={(e) => setProgrammeId(e.target.value)}
              className="govuk-input w-full px-3 py-2 text-sm"
            >
              <option value="">Standalone system (no parent inheritance)</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code}) — Inherits {p.inheritable_control_ids.length} verified controls · SoA {p.soa_status}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-sm font-bold text-[#0b0c0c] mb-2">
              Active architectural scoping tags ({selectedTags.length} selected)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {scopingTags.map((tag) => {
                const active = selectedTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    className={`text-left p-3.5 border-2 transition-colors ${
                      active
                        ? 'border-[#00703c] bg-[#f0f8f4]'
                        : 'border-[#b1b4b6] bg-white hover:bg-[#f3f2f1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#0b0c0c]">{tag.label}</span>
                      <span className={`govuk-tag ${active ? 'govuk-tag--green' : 'govuk-tag--grey'}`}>
                        {active && <Check className="w-3 h-3" />}
                        {active ? 'Active' : 'Off'}
                      </span>
                    </div>
                    <p className="text-xs text-[#505a5f] mt-1.5 leading-relaxed">{tag.description}</p>
                    <div className="font-mono text-[11px] text-[#144e81] mt-2">{tag.trim_summary}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="govuk-inset govuk-inset--yellow flex items-start gap-2.5 text-xs text-[#0b0c0c]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#f47738]" />
            <span>
              <strong>Architecture-drift staleness rule:</strong> Changing architectural tags updates the topology timestamp and automatically flags older HLD, LLD, or ITHC artefacts as <code className="font-mono font-bold">ARCH_DRIFT_STALE</code>.
            </span>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[#b1b4b6] bg-[#f3f2f1] flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="govuk-btn-secondary px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="govuk-btn-primary px-4 py-2 text-sm disabled:opacity-50"
          >
            {saving ? 'Recalculating baseline...' : 'Save scoping and inheritance'}
          </button>
        </div>
      </div>
    </div>
  );
}
