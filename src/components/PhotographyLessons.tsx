import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  ChevronRight,
  Eye,
  EyeOff,
  LayoutList,
  Printer,
  X,
} from 'lucide-react';
import {
  LessonPracticePreset,
  LessonSection,
  PHOTOGRAPHY_CURRICULUM,
} from '../data/lessonsCurriculum';

interface PhotographyLessonsProps {
  onClose: () => void;
  onLaunchPreset: (preset: LessonPracticePreset) => void;
  returnLabel: string;
}

export const PhotographyLessons: React.FC<PhotographyLessonsProps> = ({
  onClose,
  onLaunchPreset,
  returnLabel,
}) => {
  const [activeId, setActiveId] = useState<string>(PHOTOGRAPHY_CURRICULUM[0].id);
  const [lang, setLang] = useState<'si-mix' | 'en'>('si-mix');
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
  const [projectorSize, setProjectorSize] = useState<'standard' | 'large'>('standard');
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const isSi = lang === 'si-mix';
  const activeIndex = PHOTOGRAPHY_CURRICULUM.findIndex((s) => s.id === activeId);
  const activeSection = PHOTOGRAPHY_CURRICULUM[activeIndex] ?? PHOTOGRAPHY_CURRICULUM[0];

  const visibleSections: LessonSection[] =
    viewMode === 'all' ? PHOTOGRAPHY_CURRICULUM : [activeSection];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeId, viewMode]);

  const toggleAnswer = (idx: number) => {
    setRevealedAnswers((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const revealAllAnswers = (show: boolean) => {
    const next: Record<number, boolean> = {};
    PHOTOGRAPHY_CURRICULUM[7].discussionQuestions?.forEach((_, i) => {
      next[i] = show;
    });
    setRevealedAnswers(next);
  };

  const bodyTextClass = projectorSize === 'large' ? 'text-[16px] leading-relaxed' : 'text-[15px] leading-relaxed';
  const headingTextClass = projectorSize === 'large' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl';

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col text-zinc-100"
      style={{ backgroundColor: '#0b0d12' }}
    >
      {/* Top Classroom Header */}
      <header className="shrink-0 border-b border-white/10 px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
          <div>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-white">
              {isSi
                ? 'Photography Classroom Curriculum · සිංහල + EN Mix'
                : 'Photography Classroom Curriculum'}
            </h1>
            <p className="text-xs text-zinc-400">
              {isSi
                ? 'ප්‍රායෝගික Modules 8 · සැබෑ Camera Settings · 3D Lab Drills · By RyungHo (0726141910)'
                : '8 Progressive Class Modules · Concrete Camera Settings · Hands-On 3D Lab Drills · By RyungHo (0726141910)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Language Segmented Control: Sinhala-English Mix vs English */}
          <div className="flex items-center p-0.5 rounded-lg bg-zinc-900 border border-white/10">
            <button
              onClick={() => setLang('si-mix')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                isSi
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              සිංහල + EN Mix
            </button>
            <button
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                !isSi
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              English
            </button>
          </div>

          {/* View Mode Segmented Control: Single Module (Slide) vs Full Class Notes */}
          <div className="flex items-center p-0.5 rounded-lg bg-zinc-900 border border-white/10">
            <button
              onClick={() => setViewMode('single')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                viewMode === 'single'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {isSi ? 'Module වශයෙන්' : 'Module View'}
            </button>
            <button
              onClick={() => setViewMode('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
                viewMode === 'all'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>{isSi ? 'සියල්ල (8)' : 'All 8 Sections'}</span>
            </button>
          </div>

          {/* Projector Text Size Toggle */}
          <button
            onClick={() => setProjectorSize((s) => (s === 'standard' ? 'large' : 'standard'))}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
              projectorSize === 'large'
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-zinc-900 border-white/10 text-zinc-300 hover:border-white/25'
            }`}
            title="Increase font size for classroom projector"
          >
            {projectorSize === 'large' ? 'Text: Large' : 'Text: Standard'}
          </button>

          {/* Print / Save Handout */}
          <button
            onClick={() => {
              setViewMode('all');
              revealAllAnswers(true);
              window.setTimeout(() => window.print(), 120);
            }}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-zinc-900 hover:border-white/25 text-xs font-medium text-zinc-300 cursor-pointer"
            title="Switch to full view and open print dialog for class notes"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isSi ? 'Print Notes' : 'Print Notes'}</span>
          </button>

          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>{returnLabel}</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Module Outline Sidebar + Readable Class Notes */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        {/* Left Navigation Outline */}
        <aside className="shrink-0 md:w-72 border-b md:border-b-0 md:border-r border-white/10 bg-zinc-950/60 overflow-x-auto md:overflow-y-auto p-3 sm:p-4 flex flex-col justify-between">
          <div>
            <div className="hidden md:block text-xs font-medium text-zinc-400 pb-2.5 px-2">
              {isSi ? 'පාඩම් අනුපිළිවෙල (Outline)' : 'Lesson Outline'}
            </div>
            <nav className="flex md:flex-col gap-1 min-w-max md:min-w-0">
              {PHOTOGRAPHY_CURRICULUM.map((sec) => {
                const active = viewMode === 'single' && sec.id === activeId;
                return (
                  <button
                    key={sec.id}
                    onClick={() => {
                      setActiveId(sec.id);
                      if (viewMode === 'all') {
                        document
                          .getElementById(`lesson-sec-${sec.id}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                    }}
                    className={`px-3 py-2 rounded-lg text-left text-xs sm:text-[13px] transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-amber-500 text-zinc-950 font-semibold'
                        : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                    }`}
                  >
                    <span className="truncate">{isSi ? sec.navLabelSi : sec.navLabel}</span>
                    {active && <ChevronRight className="w-3.5 h-3.5 shrink-0 hidden md:block" />}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="hidden md:block pt-4 mt-4 border-t border-white/10 px-2 text-[11px] font-mono text-zinc-400">
            Developed by RyungHo · 0726141910
          </div>
        </aside>

        {/* Scrollable Lesson Content Area */}
        <main ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-10 py-6 sm:py-8">
          <div className="max-w-3xl mx-auto space-y-12 pb-12">
            {visibleSections.map((section) => (
              <section
                key={section.id}
                id={`lesson-sec-${section.id}`}
                className="space-y-6 pb-8 border-b border-white/10 last:border-b-0"
              >
                {/* Section Header */}
                <div className="space-y-2">
                  <div className="text-xs text-zinc-400 font-mono tabular-nums">
                    {isSi
                      ? `කොටස ${section.order} / ${PHOTOGRAPHY_CURRICULUM.length} · ${section.durationSi}`
                      : `Section ${section.order} of ${PHOTOGRAPHY_CURRICULUM.length} · ${section.duration}`}
                  </div>
                  <h2 className={`${headingTextClass} font-semibold tracking-tight text-white text-balance`}>
                    {isSi ? section.titleSi : section.title}
                  </h2>
                  <p className={`${bodyTextClass} text-zinc-300 max-w-2xl`}>
                    {isSi ? section.leadSi : section.lead}
                  </p>
                </div>

                {/* Subsections (Modules 1-6 & Overview) */}
                {section.subsections?.map((sub) => (
                  <div
                    key={sub.heading}
                    className="rounded-xl border border-white/10 bg-zinc-900/55 p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-base sm:text-lg font-semibold text-white">
                          {isSi ? sub.headingSi : sub.heading}
                        </h3>
                        {(isSi ? sub.summarySi : sub.summary) && (
                          <p className="text-sm text-zinc-400 max-w-2xl">
                            {isSi ? sub.summarySi : sub.summary}
                          </p>
                        )}
                      </div>

                      {sub.preset && (
                        <button
                          onClick={() => onLaunchPreset(sub.preset!)}
                          className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{isSi ? sub.preset.labelSi : sub.preset.label}</span>
                        </button>
                      )}
                    </div>

                    <ul className="list-disc pl-5 space-y-3 marker:text-amber-400">
                      {sub.bullets.map((b) => {
                        const exampleText = isSi ? b.exampleSi : b.example;
                        return (
                          <li key={b.term} className={`${bodyTextClass} text-zinc-200`}>
                            <span className="font-semibold text-white">
                              {isSi ? b.termSi : b.term}:{' '}
                            </span>
                            <span>{isSi ? b.explanationSi : b.explanation}</span>
                            {exampleText && (
                              <div className="mt-1 text-sm text-amber-200/90 font-mono tabular-nums">
                                {isSi ? 'උදාහරණය: ' : 'Example: '}
                                {exampleText}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}

                {/* Section 8: In-Class Discussion Questions */}
                {section.discussionQuestions && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg font-semibold text-white">
                        {isSi
                          ? 'Part A · පන්ති සාකච්ඡා ප්‍රශ්න (Discussion Questions)'
                          : 'Part A · In-Class Discussion Questions'}
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => revealAllAnswers(true)}
                          className="px-3 py-1.5 rounded-lg border border-white/10 bg-zinc-900 hover:border-white/25 text-xs text-zinc-300 cursor-pointer"
                        >
                          {isSi ? 'සියලු පිළිතුරු පෙන්වන්න' : 'Reveal All Instructor Notes'}
                        </button>
                        <button
                          onClick={() => revealAllAnswers(false)}
                          className="px-3 py-1.5 rounded-lg border border-white/10 bg-zinc-900 hover:border-white/25 text-xs text-zinc-400 cursor-pointer"
                        >
                          {isSi ? 'සඟවන්න' : 'Hide Notes'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {section.discussionQuestions.map((dq, idx) => {
                        const shown = Boolean(revealedAnswers[idx]);
                        return (
                          <div
                            key={dq.question}
                            className="rounded-xl border border-white/10 bg-zinc-900/55 p-4 sm:p-5 space-y-2.5"
                          >
                            <p className={`${bodyTextClass} font-medium text-white`}>
                              {isSi ? dq.questionSi : dq.question}
                            </p>
                            <button
                              onClick={() => toggleAnswer(idx)}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                            >
                              {shown ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  <span>{isSi ? 'පිළිතුර සඟවන්න' : 'Hide Instructor Note'}</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>{isSi ? 'පිළිතුර පෙන්වන්න' : 'Show Instructor Note'}</span>
                                </>
                              )}
                            </button>
                            {shown && (
                              <p className="text-sm text-zinc-300 pt-2 border-t border-white/10 leading-relaxed">
                                {isSi ? dq.instructorNoteSi : dq.instructorNote}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Section 8: Practical Simulator Drills */}
                {section.practicalExercises && (
                  <div className="space-y-4 pt-2">
                    <h3 className="text-lg font-semibold text-white">
                      {isSi
                        ? 'Part B · ප්‍රායෝගික 3D Camera Lab අභ්‍යාස'
                        : 'Part B · Hands-On Practical Exercises (3D Camera Lab)'}
                    </h3>
                    <div className="space-y-4">
                      {section.practicalExercises.map((drill) => (
                        <div
                          key={drill.title}
                          className="rounded-xl border border-white/10 bg-zinc-900/55 p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <h4 className="text-base font-semibold text-white">
                                {isSi ? drill.titleSi : drill.title}
                              </h4>
                              <p className="text-sm text-zinc-300">
                                {isSi ? drill.goalSi : drill.goal}
                              </p>
                            </div>
                            <button
                              onClick={() => onLaunchPreset(drill.preset)}
                              className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>{isSi ? drill.preset.labelSi : drill.preset.label}</span>
                            </button>
                          </div>

                          <ul className="list-disc pl-5 space-y-1.5 text-sm text-zinc-200 marker:text-emerald-400">
                            {(isSi ? drill.stepsSi : drill.steps).map((step) => (
                              <li key={step}>{step}</li>
                            ))}
                          </ul>

                          <div className="text-xs font-mono text-emerald-300 pt-1">
                            {isSi ? 'ඉලක්කය: ' : 'Success Check: '}
                            {isSi ? drill.targetCheckSi : drill.targetCheck}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ))}

            {/* Module Footer Pagination in Single-Module Mode */}
            {viewMode === 'single' && (
              <div className="flex items-center justify-between pt-2">
                <button
                  disabled={activeIndex <= 0}
                  onClick={() => {
                    if (activeIndex > 0) setActiveId(PHOTOGRAPHY_CURRICULUM[activeIndex - 1].id);
                  }}
                  className="px-4 py-2 rounded-lg border border-white/10 bg-zinc-900 text-xs font-medium text-zinc-200 hover:border-white/25 disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isSi ? 'පෙර කොටස' : 'Previous Section'}</span>
                </button>

                <span className="text-xs font-mono text-zinc-500 tabular-nums">
                  {activeIndex + 1} / {PHOTOGRAPHY_CURRICULUM.length}
                </span>

                <button
                  disabled={activeIndex >= PHOTOGRAPHY_CURRICULUM.length - 1}
                  onClick={() => {
                    if (activeIndex < PHOTOGRAPHY_CURRICULUM.length - 1) {
                      setActiveId(PHOTOGRAPHY_CURRICULUM[activeIndex + 1].id);
                    }
                  }}
                  className="px-4 py-2 rounded-lg border border-white/10 bg-zinc-900 text-xs font-medium text-zinc-200 hover:border-white/25 disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
                >
                  <span>{isSi ? 'ඊළඟ කොටස' : 'Next Section'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <footer className="pt-4 border-t border-white/10 text-xs font-mono text-zinc-400 flex flex-wrap items-center justify-between gap-2">
              <span>Developed by RyungHo · 0726141910</span>
              <span>Lumière Optical Photography Lab</span>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
};
