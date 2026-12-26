import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Layers,
  MessageSquare,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import { ASSETS } from '../types/fedprep';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  onSignIn,
  loading,
  error,
  isDark,
  onToggleTheme,
}) => {
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  return (
    <div className="min-h-screen bg-[#F2F6FF] text-slate-900 dark:bg-[#0B1221] dark:text-slate-100 flex flex-col">
      {/* Strict 3-zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-blue-100/90 dark:border-slate-800 bg-[#F2F6FF]/90 dark:bg-[#0B1221]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-blue-700 dark:text-sky-400 whitespace-nowrap shrink-0"
          >
            FEDPREP AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-blue-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#tracks" className="hover:text-blue-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0">
              Exam Tracks
            </a>
            <a href="#sync" className="hover:text-blue-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0">
              Android Sync
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="btn-3d btn-3d-secondary flex h-10 w-10 items-center justify-center rounded-xl"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-blue-600" />}
            </button>
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="btn-3d btn-3d-primary inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="mx-auto max-w-6xl px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold text-blue-600 dark:text-sky-400 tracking-wide">
                Web companion for Android &middot; Real-time cloud sync
              </p>
              <h1 className="mt-4 font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] text-balance">
                Your entire FEDPREP AI study desk, now on desktop
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Continue every AI Tutor chat, mock quiz, graded subjective answer, flashcard deck, note, and study task seamlessly between your Android phone and browser.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={loading}
                  className="btn-3d btn-3d-primary inline-flex h-12 items-center justify-center gap-2.5 rounded-2xl px-7 text-sm font-bold whitespace-nowrap shrink-0"
                >
                  {loading ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                      />
                    </svg>
                  )}
                  <span>{loading ? 'Connecting Google Account...' : 'Continue with Google'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {error && (
                <p className="mt-4 text-sm text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>FBISE Matric &amp; HSSC</span>
                <span aria-hidden="true">&middot;</span>
                <span>CSS / PMS</span>
                <span aria-hidden="true">&middot;</span>
                <span>FPSC / NTS</span>
                <span aria-hidden="true">&middot;</span>
                <span>MDCAT / ECAT</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] w-full overflow-hidden rounded-3xl border-2 border-blue-200/80 dark:border-slate-700 bg-sky-100 dark:bg-slate-900 card-3d">
                {!imgFailed.hero ? (
                  <img
                    src={ASSETS.heroStudy}
                    alt="High school student studying cheerfully at a bright desk with laptop, phone, and notebooks"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed((p) => ({ ...p, hero: true }))}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-600 to-teal-500 p-8 text-white">
                    <GraduationCap className="h-14 w-14 opacity-90" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-column Capability Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6 border-t border-blue-200/70 dark:border-slate-800 pt-8">
            <div>
              <p className="font-mono text-2xl font-bold text-blue-600 dark:text-sky-400 tabular-nums">5</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Federal &amp; competitive tracks</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">2-Way</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Android &amp; Web real-time sync</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-amber-500 dark:text-amber-400 tabular-nums">3</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">English, Roman Urdu &amp; Urdu tutor</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-blue-600 dark:text-sky-400 tabular-nums">SM-2</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Spaced-repetition flashcards</p>
            </div>
          </div>
        </section>

        {/* Feature Trio */}
        <section id="features" className="border-t border-blue-100 dark:border-slate-800 bg-white dark:bg-[#10182B] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
                Every study tool synced under one Google account
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
                Built to match the daily study flow of the Android app with wider desktop workspace comfort.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
              <article className="flex flex-col">
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-blue-100 dark:border-slate-700 bg-sky-100 dark:bg-slate-900 card-3d">
                  {!imgFailed.tutor ? (
                    <img
                      src={ASSETS.tutorVisual}
                      alt="Vibrant 3D science flasks, atomic rings, protractor, and stylus pen"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed((p) => ({ ...p, tutor: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-blue-600">
                      <MessageSquare className="h-10 w-10" />
                    </div>
                  )}
                </div>
                <p className="mt-4 text-xs font-medium text-blue-600 dark:text-sky-400">
                  Tutor &amp; Grader &middot; Multimodal
                </p>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  AI Tutor &amp; Answer Grader
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Upload a photo of a textbook numerical or ask in Roman Urdu. Submit subjective answers for rubric marks and model solutions.
                </p>
              </article>

              <article className="flex flex-col">
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-teal-100 dark:border-slate-700 bg-teal-50 dark:bg-slate-900 card-3d">
                  {!imgFailed.flashcards ? (
                    <img
                      src={ASSETS.flashcardsVisual}
                      alt="Colorful stacked index flashcards with blue gel pens and sticky tabs"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed((p) => ({ ...p, flashcards: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-teal-600">
                      <Layers className="h-10 w-10" />
                    </div>
                  )}
                </div>
                <p className="mt-4 text-xs font-medium text-teal-600 dark:text-teal-400">
                  Quizzes &middot; Flashcards &middot; Notes
                </p>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Mock Quizzes &amp; Active Recall
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Generate chapter-wise MCQs with explanations, convert topics into SM-2 flashcard decks, and organize revision notes effortlessly.
                </p>
              </article>

              <article className="flex flex-col">
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-blue-100 dark:border-slate-700 bg-sky-100 dark:bg-slate-900 card-3d">
                  {!imgFailed.sync ? (
                    <img
                      src={ASSETS.syncDevices}
                      alt="Silver laptop and cobalt blue smartphone on bright pedestal"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed((p) => ({ ...p, sync: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-blue-600">
                      <RefreshCw className="h-10 w-10" />
                    </div>
                  )}
                </div>
                <p className="mt-4 text-xs font-medium text-blue-600 dark:text-sky-400">
                  Cloud Sync &middot; Live Updates
                </p>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Android-to-Web Sync Bridge
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Every completed task, quiz attempt, flashcard review, and note updates instantly across your signed-in Android and Web devices.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Exam Tracks & Sync Section */}
        <section id="tracks" className="mx-auto max-w-6xl px-5 sm:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                Supported exam tracks
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Switch your active track at any time from your dashboard or sync settings.
              </p>
              <ul className="mt-6 divide-y divide-blue-100 dark:divide-slate-800 border-t border-b border-blue-100 dark:border-slate-800">
                {[
                  { name: 'FBISE Matric (Class 9–10)', meta: 'Physics, Chemistry, Math, Bio, CS, English, Pak Studies' },
                  { name: 'FBISE HSSC (Class 11–12)', meta: 'Pre-Medical, Pre-Engineering, ICS & Humanities' },
                  { name: 'CSS / PMS Competitive Exams', meta: 'Essay, Current Affairs, Pakistan Affairs, IR, Science' },
                  { name: 'FPSC / NTS / PPSC Recruitment', meta: 'GK, Analytical Reasoning, English, Everyday Science' },
                  { name: 'MDCAT / ECAT University Tests', meta: 'High-speed MCQ practice with step-by-step explanations' },
                ].map((item) => (
                  <li key={item.name} className="flex items-start gap-3 py-4">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{item.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.meta}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div id="sync" className="rounded-3xl border-2 border-blue-100 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 sm:p-8">
              <div className="flex items-center gap-2.5 text-blue-600 dark:text-sky-400">
                <BookOpen className="h-5 w-5" />
                <span className="text-sm font-semibold">How Android ↔ Web sync works</span>
              </div>
              <ol className="mt-5 space-y-4 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-sky-400 mt-0.5">01.</span>
                  <span>Sign in here using the same Google account linked to your FEDPREP AI Android app.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-sky-400 mt-0.5">02.</span>
                  <span>Open the <strong className="text-slate-900 dark:text-white font-semibold">Sync &amp; Settings</strong> tab to copy the exact Firestore Project ID, Database ID, and collection paths for your Android app.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-sky-400 mt-0.5">03.</span>
                  <span>Every chat, quiz score, note, task, and flashcard review syncs in real time with owner-only security rules.</span>
                </li>
              </ol>
              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="btn-3d btn-3d-primary mt-7 w-full inline-flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-bold"
              >
                <span>Open FEDPREP AI Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-blue-100 dark:border-slate-800 py-6">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2 px-5 sm:px-8 text-xs text-slate-500 dark:text-slate-400">
          <span>FEDPREP AI &middot; Cross-device exam preparation workspace</span>
          <span>Encrypted sync via Google Sign-In &amp; Cloud Firestore</span>
        </div>
      </footer>
    </div>
  );
};
