import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  FileText,
  HelpCircle,
  Lock,
  Search,
} from 'lucide-react';
import {
  ASSURANCE_POLICY_LINKS,
  FAQ_CATEGORIES,
  FAQ_ITEMS,
  GLOSSARY_CATEGORIES,
  GLOSSARY_ENTRIES,
  HOW_TO_SUBMIT_STEPS,
  POLICY_CATEGORIES,
  SUBMISSION_DOCUMENT_GUIDE,
  type FaqCategory,
  type GlossaryCategory,
  type PolicyCategory,
} from '../data/guidance';
import type { BootstrapPayload } from '../types/aegis';
import type { ActiveTab } from './TopShell';

export type GuidanceSection = 'glossary' | 'faq' | 'how-to-submit' | 'policies-and-documents';

interface GuidanceViewProps {
  initialSection: GuidanceSection;
  scrollNonce: number;
  policyExcerpts: BootstrapPayload['policy_excerpts'];
  onBackToFrontDoor: () => void;
  onNavigateTab: (tab: Exclude<ActiveTab, 'guidance'>) => void;
}

export function GuidanceView({
  initialSection,
  scrollNonce,
  policyExcerpts,
  onBackToFrontDoor,
  onNavigateTab,
}: GuidanceViewProps) {
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryCategory, setGlossaryCategory] = useState<GlossaryCategory | 'ALL'>('ALL');
  const [faqCategory, setFaqCategory] = useState<FaqCategory | 'ALL'>('ALL');
  const [policyCategory, setPolicyCategory] = useState<PolicyCategory | 'ALL'>('ALL');
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({
    'faq-how-to-fill-submission': true,
    'faq-required-documents-policies': true,
  });

  // Scroll smoothly to the requested section whenever opened or toggled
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

  const filteredPolicies = useMemo(() => {
    return ASSURANCE_POLICY_LINKS.filter(
      (p) => policyCategory === 'ALL' || p.category === policyCategory
    );
  }, [policyCategory]);

  const allVisibleFaqsOpen =
    filteredFaqs.length > 0 && filteredFaqs.every((item) => Boolean(openFaqIds[item.id]));

  const toggleAllFaqs = () => {
    const next = { ...openFaqIds };
    for (const item of filteredFaqs) {
      next[item.id] = !allVisibleFaqsOpen;
    }
    setOpenFaqIds(next);
  };

  const toggleFaq = (id: string) =>
    setOpenFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));

  const jumpToSection = (section: GuidanceSection) => {
    if (section === 'glossary') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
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
                Defence cyber assurance glossary, FAQ and submission policy guide
              </h1>
              <p className="text-base text-[#0b0c0c] max-w-3xl leading-relaxed">
                Plain-English definitions of UK MOD Secure by Design terms, frequently asked questions, a 5-step
                guide on how to fill in an assurance submission, and direct links to applicable UK Government, MOD,
                and NCSC policies.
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
                    className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 font-medium inline-flex items-center gap-2 text-left"
                  >
                    <span className="text-[#505a5f] no-underline">—</span>
                    <span>Glossary of terms ({GLOSSARY_ENTRIES.length} entries)</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => jumpToSection('faq')}
                    className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 font-medium inline-flex items-center gap-2 text-left"
                  >
                    <span className="text-[#505a5f] no-underline">—</span>
                    <span>Frequently asked questions ({FAQ_ITEMS.length} answers)</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => jumpToSection('how-to-submit')}
                    className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 font-medium inline-flex items-center gap-2 text-left"
                  >
                    <span className="text-[#505a5f] no-underline">—</span>
                    <span>How to fill in an assurance submission ({HOW_TO_SUBMIT_STEPS.length} steps)</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => jumpToSection('policies-and-documents')}
                    className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 font-medium inline-flex items-center gap-2 text-left"
                  >
                    <span className="text-[#505a5f] no-underline">—</span>
                    <span>Applicable policies &amp; required documents ({ASSURANCE_POLICY_LINKS.length} links)</span>
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-14">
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
        <section id="faq" className="scroll-mt-36 space-y-10">
          <div className="space-y-5">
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

            {/* Quick Jump Callout Inside FAQ */}
            <div className="govuk-inset govuk-inset--blue flex flex-wrap items-center justify-between gap-3 text-sm">
              <div className="text-[#0b0c0c]">
                Looking for step-by-step instructions or official UK MOD / NCSC documents? Jump straight to the guides
                below:
              </div>
              <div className="flex flex-wrap items-center gap-4 font-bold">
                <button
                  type="button"
                  onClick={() => jumpToSection('how-to-submit')}
                  className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2"
                >
                  How to fill in a submission (5 steps)
                </button>
                <button
                  type="button"
                  onClick={() => jumpToSection('policies-and-documents')}
                  className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2"
                >
                  Applicable policies &amp; required documents
                </button>
              </div>
            </div>

            {/* Official GOV.UK Accordion Master Control */}
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#505a5f]">
                Select any question below to expand guidance and official policy links, or expand all sections together.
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

                        {item.policyLinks && item.policyLinks.length > 0 && (
                          <div className="bg-[#f3f2f1] border-l-4 border-[#1d70b8] p-3 space-y-1.5">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[#505a5f]">
                              Applicable policy &amp; guidance links
                            </div>
                            <ul className="space-y-1">
                              {item.policyLinks.map((ref) => (
                                <li key={ref.url} className="text-xs flex flex-wrap items-center gap-2">
                                  <a
                                    href={ref.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 font-bold inline-flex items-center gap-1"
                                  >
                                    <span>{ref.label}</span>
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                  </a>
                                  <span className="text-[#505a5f] font-mono">({ref.source} · opens in new tab)</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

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
          </div>

          {/* SUBSECTION 2A: HOW TO FILL IN A SUBMISSION (#how-to-submit) */}
          <div id="how-to-submit" className="scroll-mt-36 space-y-5 pt-2">
            <div className="border-b-2 border-[#0b0c0c] pb-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#505a5f]">
                <CheckSquare className="w-4 h-4 text-[#00703c]" />
                FAQ Guide · Step-by-step walkthrough
              </div>
              <h3 className="text-2xl font-bold text-[#0b0c0c] mt-0.5">
                How to fill in and submit an assurance package
              </h3>
              <p className="text-sm text-[#505a5f] mt-1 max-w-3xl">
                Follow these 5 steps to register a capability, inherit platform controls, upload valid evidence,
                resolve live telemetry alerts, and obtain an SRO-signed Statement of Assurance.
              </p>
            </div>

            <ol className="space-y-4">
              {HOW_TO_SUBMIT_STEPS.map((step) => (
                <li
                  key={step.stepNumber}
                  className="bg-white border border-[#b1b4b6] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5"
                >
                  <div className="lg:col-span-8 flex items-start gap-4">
                    <div
                      aria-hidden="true"
                      className="w-9 h-9 rounded-full bg-[#0b0c0c] text-white font-mono font-bold text-sm flex items-center justify-center shrink-0 mt-0.5"
                    >
                      {step.stepNumber}
                    </div>
                    <div className="space-y-2.5">
                      <div>
                        <h4 className="text-lg font-bold text-[#0b0c0c] leading-snug">{step.title}</h4>
                        <p className="text-sm text-[#505a5f] mt-0.5">{step.summary}</p>
                      </div>
                      <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#0b0c0c]">
                        {step.checklist.map((item, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="lg:col-span-4 bg-[#f3f2f1] border border-[#b1b4b6] p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#505a5f]">
                        Reference guidance for Step {step.stepNumber}
                      </div>
                      <ul className="space-y-1.5">
                        {step.policyLinks.map((link) => (
                          <li key={link.url} className="text-xs">
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 font-bold inline-flex items-center gap-1"
                            >
                              <span>{link.label}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                            <span className="text-[#505a5f] font-mono ml-1">({link.source})</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigateTab(step.appTarget)}
                      className="govuk-btn-primary w-full py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <span>{step.appActionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* SUBSECTION 2B: APPLICABLE POLICIES & REQUIRED DOCUMENTS (#policies-and-documents) */}
          <div id="policies-and-documents" className="scroll-mt-36 space-y-8 pt-2">
            {/* Part 1: Verified External Policies & Standards */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#0b0c0c] pb-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#505a5f]">
                    <FileText className="w-4 h-4 text-[#1d70b8]" />
                    FAQ Policy Library · Official UK Government, MOD &amp; NCSC Links
                  </div>
                  <h3 className="text-2xl font-bold text-[#0b0c0c] mt-0.5">
                    Applicable assurance policies and guidance documents
                  </h3>
                </div>
                <span className="govuk-tag govuk-tag--blue tabular-nums">
                  {filteredPolicies.length} verified public links
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPolicyCategory('ALL')}
                  className={`px-3 py-1.5 text-xs font-bold border transition-colors ${
                    policyCategory === 'ALL'
                      ? 'bg-[#0b0c0c] text-white border-[#0b0c0c]'
                      : 'bg-[#f3f2f1] text-[#0b0c0c] border-[#b1b4b6] hover:bg-[#dbdad9]'
                  }`}
                >
                  All policies ({ASSURANCE_POLICY_LINKS.length})
                </button>
                {POLICY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPolicyCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-bold border transition-colors ${
                      policyCategory === cat
                        ? 'bg-[#1d70b8] text-white border-[#1d70b8]'
                        : 'bg-[#f3f2f1] text-[#0b0c0c] border-[#b1b4b6] hover:bg-[#dbdad9]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPolicies.map((pol) => (
                  <a
                    key={pol.id}
                    href={pol.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group bg-white hover:bg-[#f3f2f1] border border-[#b1b4b6] border-t-4 border-t-[#1d70b8] p-4 flex flex-col justify-between gap-3 transition-colors"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="govuk-tag govuk-tag--grey font-mono">{pol.code}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#1d70b8] shrink-0" />
                      </div>
                      <div className="text-base font-bold text-[#1d70b8] group-hover:text-[#003078] underline underline-offset-2 leading-snug">
                        {pol.title}
                      </div>
                      <p className="text-xs text-[#0b0c0c] leading-relaxed">{pol.summary}</p>
                    </div>
                    <div className="pt-2 border-t border-[#b1b4b6]/60 flex items-center justify-between text-[11px] font-mono text-[#505a5f]">
                      <span>{pol.publisher}</span>
                      <span>Opens in new tab</span>
                    </div>
                  </a>
                ))}
              </div>
            </div>

            {/* Part 2: Internal MODNET Policy Excerpts Grounded in Aegis CAAT */}
            {policyExcerpts.length > 0 && (
              <div className="bg-[#f3f2f1] border border-[#b1b4b6] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#b1b4b6] pb-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#505a5f]">
                      <Lock className="w-3.5 h-3.5 text-[#0b0c0c]" />
                      Internal MODNET / DefNet Policies Loaded in Aegis CAAT
                    </div>
                    <h4 className="text-lg font-bold text-[#0b0c0c] mt-0.5">
                      Active JSP 440, JSP 604, NCSC CAF &amp; Def Stan 05-138 clause excerpts
                    </h4>
                  </div>
                  <span className="govuk-tag govuk-tag--yellow">Full JSP texts on MODNET / DefNet</span>
                </div>
                <p className="text-xs text-[#505a5f] leading-relaxed">
                  Full Joint Service Publications (such as <strong>JSP 440 Leaflet 5C</strong> and{' '}
                  <strong>JSP 604</strong>) are maintained internally on MODNET / DefNet via your MOD project sponsor.
                  The binding clauses below are actively grounded into the Delivery Co-Pilot and Assessor AI gap checks:
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {policyExcerpts.map((ex) => (
                    <div
                      key={ex.id}
                      className="bg-white border border-[#b1b4b6] border-l-4 border-l-[#0b0c0c] p-3.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#0b0c0c]">{ex.clause_code}</span>
                        <span className="govuk-tag govuk-tag--blue">{ex.code}</span>
                      </div>
                      <div className="text-sm font-bold text-[#0b0c0c]">{ex.title}</div>
                      <p className="text-xs text-[#0b0c0c] leading-relaxed">{ex.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Part 3: Required Submission Documents & Freshness Matrix */}
            <div className="bg-white border border-[#b1b4b6]">
              <div className="px-5 py-4 border-b border-[#b1b4b6] bg-[#f3f2f1] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#505a5f]">
                    <FileCheck2 className="w-4 h-4 text-[#00703c]" />
                    Submission Evidence Checklist
                  </div>
                  <h4 className="text-lg font-bold text-[#0b0c0c] mt-0.5">
                    Required assurance documents, content expectations and Dual Staleness rules
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('workspace')}
                  className="govuk-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                >
                  Open Evidence Vault
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#f3f2f1] border-b-2 border-[#0b0c0c] text-[#0b0c0c] font-bold text-left">
                    <tr>
                      <th className="px-4 py-3 w-28">Artefact</th>
                      <th className="px-3 py-3 w-48">Document &amp; trigger</th>
                      <th className="px-3 py-3">What to include in your submission</th>
                      <th className="px-3 py-3 w-56">Freshness / Dual Staleness rule</th>
                      <th className="px-4 py-3 w-52">Governing guidance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#b1b4b6]">
                    {SUBMISSION_DOCUMENT_GUIDE.map((doc) => (
                      <tr key={doc.docType} className="align-top hover:bg-[#f3f2f1]/50">
                        <td className="px-4 py-3">
                          <span className="govuk-tag govuk-tag--blue font-mono">{doc.docType}</span>
                        </td>
                        <td className="px-3 py-3 space-y-1">
                          <div className="font-bold text-[#0b0c0c]">{doc.name}</div>
                          <div className="text-[11px] text-[#505a5f]">{doc.whenRequired}</div>
                        </td>
                        <td className="px-3 py-3 text-[#0b0c0c] leading-relaxed">{doc.whatToInclude}</td>
                        <td className="px-3 py-3 text-[#505a5f] leading-relaxed">{doc.freshnessRule}</td>
                        <td className="px-4 py-3">
                          <a
                            href={doc.guidanceLink.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#1d70b8] hover:text-[#003078] underline underline-offset-2 font-bold inline-flex items-center gap-1"
                          >
                            <span>{doc.guidanceLink.label}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                          <div className="font-mono text-[10px] text-[#505a5f] mt-0.5">
                            {doc.guidanceLink.source} · opens in new tab
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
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
