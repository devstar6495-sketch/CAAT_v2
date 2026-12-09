import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Search,
} from 'lucide-react';
import {
  FAQ_CATEGORIES,
  FAQ_ITEMS,
  GLOSSARY_CATEGORIES,
  GLOSSARY_ENTRIES,
  type FaqCategory,
  type GlossaryCategory,
} from '../data/guidance';
import type { ActiveTab } from './TopShell';

export type GuidanceSection = 'glossary' | 'faq';

interface GuidanceViewProps {
  initialSection: GuidanceSection;
  scrollNonce: number;
  onBackToFrontDoor: () => void;
  onNavigateTab: (tab: Exclude<ActiveTab, 'guidance'>) => void;
}

export function GuidanceView({
  initialSection,
  scrollNonce,
  onBackToFrontDoor,
  onNavigateTab,
}: GuidanceViewProps) {
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryCategory, setGlossaryCategory] = useState<GlossaryCategory | 'ALL'>('ALL');
  const [faqCategory, setFaqCategory] = useState<FaqCategory | 'ALL'>('ALL');
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({
    'faq-register-system': true,
    'faq-tlb-spider': true,
  });

  // Scroll smoothly to the requested section (#glossary or #faq) whenever opened or toggled
  useEffect(() => {
    if (initialSection === 'glossary') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(initialSection);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [initialSection, scrollNonce]);

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    return GLOSSARY_ENTRIES.filter((entry) => {
      if (glossaryCategory !== 'ALL' && entry.category !== glossaryCategory) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.fullName.toLowerCase().includes(q) ||
        entry.definition.toLowerCase().includes(q) ||
        entry.reference.toLowerCase().includes(q)
      );
    });
  }, [glossaryQuery, glossaryCategory]);

  const filteredFaqs = useMemo(() => {
    return FAQ_ITEMS.filter((item) => faqCategory === 'ALL' || item.category === faqCategory);
  }, [faqCategory]);

  const allVisibleFaqsOpen =
    filteredFaqs.length > 0 && filteredFaqs.every((item) => Boolean(openFaqIds[item.id]));

  const toggleAllFaqs = () => {
    if (allVisibleFaqsOpen) {
      const next = { ...openFaqIds };
      for (const item of filteredFaqs) next[item.id] = false;
      setOpenFaqIds(next);
    } else {
      const next = { ...openFaqIds };
      for (const item of filteredFaqs) next[item.id] = true;
      setOpenFaqIds(next);
    }
  };

  const toggleFaq = (id: string) =>
    setOpenFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));

  const jumpToSection = (section: GuidanceSection) => {
    const el = document.getElementById(section);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div>
      {/* GOV.UK Guidance Header Band */}
      <section className="bg-[#f3f2f1] border-b border-[#b1b4b6]">
        <div className="max-w-[1440px] mx-auto px-4 py-6 space-y-4">
          <button
            type="button"
            onClick={onBackToFrontDoor}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0b0c0c] underline underline-offset-4 decoration-[#0b0c0c] hover:text-[#1d70b8] hover:decoration-[#1d70b8]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Front door
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 space-y-2">
              <div className="font-mono text-xs uppercase tracking-wider text-[#505a5f]">
                Guidance and Reference · JSP 440 Leaflet 5C (Secure by Design)
              </div>
              <h1 className="text-3xl md:text-4xl font-bold text-[#0b0c0c] leading-tight">
                Defence cyber assurance glossary and frequently asked questions
              </h1>
              <p className="text-base text-[#0b0c0c] max-w-3xl leading-relaxed">
                Plain-English definitions of UK MOD Secure by Design terms and practical answers covering
                system registration, Programme Inheritance, TLB Spider Diagrams, CySOC blindspots, and SRO sign-off.
              </p>
            </div>

            {/* Official GOV.UK Contents Jump Box */}
            <nav
              aria-label="Guidance contents"
              className="lg:col-span-4 bg-white border border-[#b1b4b6] border-t-4 border-t-[#1d70b8] p-4 space-y-2"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-[#505a5f]">Contents</div>
              <ul className="space-y-1.5 text-sm">
                <li>
                  <button
                    type="button"
                    onClick={() => jumpToSection('glossary')}
                    className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 font-medium inline-flex items-center gap-2"
                  >
                    <span className="text-[#505a5f] no-underline">—</span>
                    <span>Glossary of terms ({GLOSSARY_ENTRIES.length} entries)</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => jumpToSection('faq')}
                    className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 font-medium inline-flex items-center gap-2"
                  >
                    <span className="text-[#505a5f] no-underline">—</span>
                    <span>Frequently asked questions ({FAQ_ITEMS.length} answers)</span>
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-12">
        {/* SECTION 1: GLOSSARY (#glossary) */}
        <section id="glossary" className="scroll-mt-36 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#0b0c0c] pb-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#505a5f]">
                <BookOpen className="w-4 h-4 text-[#1d70b8]" />
                Section 1 · A–Z Reference
              </div>
              <h2 className="text-2xl font-bold text-[#0b0c0c] mt-0.5">
                Glossary of Defence cyber assurance terms
              </h2>
            </div>
            <span className="govuk-tag govuk-tag--blue tabular-nums">
              Showing {filteredGlossary.length} of {GLOSSARY_ENTRIES.length} terms
            </span>
          </div>

          {/* Search + Category Filter Strip */}
          <div className="bg-[#f3f2f1] border border-[#b1b4b6] p-4 flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#505a5f] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search glossary terms"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="Search acronym, term, or keyword (e.g., TLB, SoA, RBC, CySOC, OSCAL)..."
                className="govuk-input w-full pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGlossaryCategory('ALL')}
                className={`px-3 py-1.5 text-xs font-bold border transition-colors ${
                  glossaryCategory === 'ALL'
                    ? 'bg-[#0b0c0c] text-white border-[#0b0c0c]'
                    : 'bg-white text-[#0b0c0c] border-[#b1b4b6] hover:bg-[#dbdad9]'
                }`}
              >
                All
              </button>
              {GLOSSARY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGlossaryCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-bold border transition-colors ${
                    glossaryCategory === cat
                      ? 'bg-[#1d70b8] text-white border-[#1d70b8]'
                      : 'bg-white text-[#0b0c0c] border-[#b1b4b6] hover:bg-[#dbdad9]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredGlossary.length === 0 ? (
            <div className="govuk-inset govuk-inset--blue text-sm text-[#0b0c0c]">
              No glossary terms match <strong>&ldquo;{glossaryQuery}&rdquo;</strong>. Clear the filter to view all{' '}
              {GLOSSARY_ENTRIES.length} terms.
            </div>
          ) : (
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredGlossary.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-white border border-[#b1b4b6] border-l-4 border-l-[#1d70b8] p-4 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <dt className="text-base font-bold text-[#0b0c0c] font-mono">{entry.term}</dt>
                      <span className="govuk-tag govuk-tag--grey">{entry.category}</span>
                    </div>
                    <div className="text-xs font-bold text-[#1d70b8]">{entry.fullName}</div>
                    <dd className="text-sm text-[#0b0c0c] leading-relaxed">{entry.definition}</dd>
                  </div>
                  <div className="pt-2 border-t border-[#f3f2f1] font-mono text-[11px] text-[#505a5f]">
                    Reference: {entry.reference}
                  </div>
                </div>
              ))}
            </dl>
          )}
        </section>

        {/* SECTION 2: FREQUENTLY ASKED QUESTIONS (#faq) */}
        <section id="faq" className="scroll-mt-36 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#0b0c0c] pb-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#505a5f]">
                <HelpCircle className="w-4 h-4 text-[#00703c]" />
                Section 2 · Frequently Asked Questions
              </div>
              <h2 className="text-2xl font-bold text-[#0b0c0c] mt-0.5">
                Frequently asked questions (FAQ)
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', ...FAQ_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFaqCategory(cat)}
                  className={`px-2.5 py-1 text-xs font-bold border transition-colors ${
                    faqCategory === cat
                      ? 'bg-[#0b0c0c] text-white border-[#0b0c0c]'
                      : 'bg-[#f3f2f1] text-[#0b0c0c] border-[#b1b4b6] hover:bg-[#dbdad9]'
                  }`}
                >
                  {cat === 'ALL' ? 'All topics' : cat}
                </button>
              ))}
            </div>
          </div>

          {/* Official GOV.UK Accordion Master Control */}
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#505a5f]">
              Select any question below to expand guidance, or expand all answers together.
            </p>
            <button
              type="button"
              onClick={toggleAllFaqs}
              className="text-sm font-bold text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 inline-flex items-center gap-1"
            >
              {allVisibleFaqsOpen ? (
                <>
                  <ChevronUp className="w-4 h-4" /> Hide all sections
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" /> Show all sections
                </>
              )}
            </button>
          </div>

          {/* Official GOV.UK Accordion List */}
          <div className="border-t border-[#b1b4b6] divide-y divide-[#b1b4b6] bg-white">
            {filteredFaqs.map((item) => {
              const isOpen = Boolean(openFaqIds[item.id]);
              return (
                <div key={item.id} className="border-b border-[#b1b4b6] last:border-b-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleFaq(item.id)}
                    className="w-full text-left py-4 px-2 hover:bg-[#f3f2f1] flex items-start justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-1">
                      <span className="govuk-tag govuk-tag--grey">{item.category}</span>
                      <div className="text-lg font-bold text-[#0b0c0c] leading-snug">{item.question}</div>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-[#1d70b8] inline-flex items-center gap-1 pt-1">
                      {isOpen ? (
                        <>
                          Hide <ChevronUp className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          Show <ChevronDown className="w-4 h-4" />
                        </>
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-2 pb-5 pt-1 space-y-3 max-w-4xl">
                      <p className="text-sm text-[#0b0c0c] leading-relaxed">{item.answer}</p>
                      {item.relatedAction && (
                        <button
                          type="button"
                          onClick={() => onNavigateTab(item.relatedAction!.target)}
                          className="text-sm font-bold text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 inline-flex items-center gap-1.5"
                        >
                          {item.relatedAction.label}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Return Strip */}
        <div className="pt-4 border-t border-[#b1b4b6] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToFrontDoor}
            className="govuk-btn-secondary px-4 py-2 text-sm inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Front door
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('dashboard')}
            className="govuk-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5"
          >
            Open Executive Portfolio
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
