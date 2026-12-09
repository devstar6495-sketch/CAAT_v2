import { useState } from 'react';
import { Bot, Cpu, Lock, Send, Sparkles, X } from 'lucide-react';
import { api } from '../services/api';
import type { SroChatResponse, UserPersona } from '../types/aegis';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  meta?: SroChatResponse;
}

interface SroAdvisorDrawerProps {
  open: boolean;
  onClose: () => void;
  persona: UserPersona;
  focusSystemId: string | null;
  focusSystemName: string | null;
  portfolioFilters: Record<string, unknown>;
  scopedSystemCount: number;
}

const DEFAULT_PROMPTS = [
  'Compare TLB maturity across all 7 JSP 440 SbD principles and highlight weakest areas',
  'Which of my systems are Blindspots or highest risk right now, and why?',
  'Which expired or architecture-drift stale documents threaten upcoming SoAs?',
  'Simulate closing critical CVEs & issuing an RBC on Bowman OS — how does posture move?',
  'Draft a time-bound Risk Balance Case rationale for my highest-risk system',
];

export function SroAdvisorDrawer({
  open,
  onClose,
  persona,
  focusSystemId,
  focusSystemName,
  portfolioFilters,
  scopedSystemCount,
}: SroAdvisorDrawerProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: `Ready to interrogate your **${scopedSystemCount} authorised system(s)** under **${persona.display_name}** (${persona.role}). Ask about blindspots, document staleness, CVE risk severity, or run a read-only mitigation simulation.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const sendMessage = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setLoading(true);
    try {
      const res = await api.sroChat({
        message: clean,
        system_id: focusSystemId,
        portfolio_filters: portfolioFilters,
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.assistant_message, meta: res }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `**Guardrail / Request Notice:** ${(err as Error).message}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0b0c0c]/60">
      <aside className="w-full max-w-[470px] bg-white border-l-4 border-[#0b0c0c] h-full flex flex-col shadow-2xl">
        <div className="bg-[#0b0c0c] text-white px-5 py-4 border-b-4 border-[#1d70b8] flex items-start justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#b1b4b6] flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-white" />
              AGENT 2 · SRO PORTFOLIO ADVISOR (GOOGLE ADK)
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">Executive risk and mitigation advisor</h2>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="govuk-tag govuk-tag--blue">ABAC Scope: {scopedSystemCount} Systems</span>
              {focusSystemName && (
                <span className="govuk-tag govuk-tag--yellow truncate max-w-[190px]">
                  Focus: {focusSystemName}
                </span>
              )}
              <span className="govuk-tag govuk-tag--green inline-flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" /> Read-only
              </span>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-white hover:text-[#ffdd00] p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-[#b1b4b6] bg-[#f3f2f1] flex gap-1.5 overflow-x-auto">
          {DEFAULT_PROMPTS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              disabled={loading}
              onClick={() => sendMessage(p)}
              className="shrink-0 text-xs px-2.5 py-1 border border-[#0b0c0c] bg-white text-[#1d70b8] font-medium hover:bg-[#ffdd00] hover:text-[#0b0c0c] transition-colors"
            >
              {p.length > 42 ? `${p.slice(0, 42)}…` : p}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`p-3.5 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'ml-8 bg-[#1d70b8] text-white border border-[#003078]'
                  : 'mr-2 bg-[#f3f2f1] border-l-4 border-[#0b0c0c] text-[#0b0c0c]'
              }`}
            >
              <div className="whitespace-pre-wrap">{m.text}</div>
              {m.meta && (
                <div className="mt-2.5 pt-2 border-t border-[#b1b4b6] space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="govuk-tag govuk-tag--green inline-flex items-center gap-1">
                      <Cpu className="w-3 h-3" /> {m.meta.engine} ({m.meta.model})
                    </span>
                    <span className="govuk-tag govuk-tag--blue">{m.meta.grounding_state}</span>
                  </div>
                  {m.meta.tools_used.length > 0 && (
                    <div className="font-mono text-[10px] text-[#505a5f]">
                      ADK Tools: {m.meta.tools_used.join(' → ')}
                    </div>
                  )}
                  {m.meta.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {m.meta.citations.map((c) => (
                        <span key={c} className="govuk-tag govuk-tag--grey">{c}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="govuk-inset govuk-inset--blue text-xs font-mono text-[#144e81] flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              Querying ABAC portfolio tools and Vertex AI (europe-west2)...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3.5 border-t border-[#b1b4b6] bg-[#f3f2f1] flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about blindspots, risks, or mitigations..."
            className="govuk-input flex-1 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="govuk-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </aside>
    </div>
  );
}
