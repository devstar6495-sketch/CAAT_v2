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
      text: `Ready to interrogate your **${scopedSystemCount} authorised system(s)** under **${persona.display_name}** (${persona.role}). Ask me about blindspots, document staleness, CVE risk severity, or run a read-only mitigation simulation.`,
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
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
      <aside className="w-full max-w-[460px] bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl">
        {/* Drawer Header */}
        <div className="cmd-grid-bg px-5 py-4 border-b border-slate-800 flex items-start justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5" />
              AGENT 2 · SRO PORTFOLIO ADVISOR (GOOGLE ADK)
            </div>
            <h2 className="text-base font-bold text-white mt-0.5">Executive Risk &amp; Mitigation Chatbot</h2>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                ABAC Scope: {scopedSystemCount} Systems
              </span>
              {focusSystemName && (
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 truncate max-w-[190px]">
                  Focus: {focusSystemName}
                </span>
              )}
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" /> READ-ONLY
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Starter Executive Chips */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex gap-1.5 overflow-x-auto">
          {DEFAULT_PROMPTS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              disabled={loading}
              onClick={() => sendMessage(p)}
              className="shrink-0 text-[11px] px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-amber-500 transition-colors"
            >
              {p.length > 44 ? `${p.slice(0, 44)}…` : p}
            </button>
          ))}
        </div>

        {/* Transcript */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-xl p-3.5 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'ml-8 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                  : 'mr-2 bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              <div className="whitespace-pre-wrap">{m.text}</div>
              {m.meta && (
                <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <Cpu className="w-3 h-3" /> {m.meta.engine} ({m.meta.model})
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300">
                      {m.meta.grounding_state}
                    </span>
                  </div>
                  {m.meta.tools_used.length > 0 && (
                    <div className="font-mono text-[10px] text-slate-500">
                      ADK Tools: {m.meta.tools_used.join(' → ')}
                    </div>
                  )}
                  {m.meta.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {m.meta.citations.map((c) => (
                        <span
                          key={c}
                          className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-xs font-mono text-amber-600 dark:text-amber-400 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              Querying ABAC portfolio tools &amp; Vertex AI (europe-west2)...
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about blindspots, risks, or mitigations..."
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </aside>
    </div>
  );
}
