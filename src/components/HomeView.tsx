import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  CheckSquare,
  Flame,
  Layers,
  MessageSquare,
  Plus,
  RefreshCw,
  Square,
  Target,
  Trophy,
} from 'lucide-react';
import {
  type AppSection,
  EXAM_TRACKS,
  type FlashcardDeck,
  getTodayISO,
  getTrackInfo,
  type QuizAttempt,
  type StudyNote,
  type StudyTask,
  type UserProfile,
} from '../types/fedprep';
import { fetchStudyBrief } from '../lib/api';
import { seedStarterPack, toggleTaskComplete, updateProfilePreferences } from '../lib/firestoreSync';

interface HomeViewProps {
  uid: string;
  profile: UserProfile;
  attempts: QuizAttempt[];
  decks: FlashcardDeck[];
  notes: StudyNote[];
  tasks: StudyTask[];
  onNavigate: (section: AppSection) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  uid,
  profile,
  attempts,
  decks,
  notes,
  tasks,
  onNavigate,
}) => {
  const [brief, setBrief] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const today = getTodayISO();
  const trackInfo = getTrackInfo(profile.examTrack);

  const metrics = useMemo(() => {
    const todayTasks = tasks.filter((t) => t.dueDate === today);
    const doneToday = todayTasks.filter((t) => t.completed).length;
    const completedMinutesToday = todayTasks
      .filter((t) => t.completed)
      .reduce((acc, t) => acc + t.durationMinutes, 0);
    const avgAccuracy =
      attempts.length > 0
        ? Math.round(attempts.reduce((acc, a) => acc + a.accuracyPercent, 0) / attempts.length)
        : 0;
    const totalCards = decks.reduce((acc, d) => acc + d.cardCount, 0);
    const goalPct = Math.min(100, Math.round((completedMinutesToday / Math.max(10, profile.dailyGoalMinutes)) * 100));

    // Subject mastery from quiz attempts
    const subjectMap = new Map<string, { sum: number; count: number }>();
    for (const a of attempts) {
      const prev = subjectMap.get(a.subject) ?? { sum: 0, count: 0 };
      subjectMap.set(a.subject, { sum: prev.sum + a.accuracyPercent, count: prev.count + 1 });
    }
    const subjectMastery = Array.from(subjectMap.entries())
      .map(([subject, { sum, count }]) => ({
        subject,
        avg: Math.round(sum / count),
        quizzes: count,
      }))
      .sort((a, b) => a.avg - b.avg);

    return {
      todayTasks,
      doneToday,
      completedMinutesToday,
      avgAccuracy,
      totalCards,
      goalPct,
      subjectMastery,
    };
  }, [attempts, decks, profile.dailyGoalMinutes, tasks, today]);

  const daysUntilExam = useMemo(() => {
    if (!profile.targetExamDate) return null;
    const target = new Date(profile.targetExamDate + 'T00:00:00');
    const now = new Date(today + 'T00:00:00');
    const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  }, [profile.targetExamDate, today]);

  const handleLoadBrief = async () => {
    setBriefLoading(true);
    setBriefError(null);
    try {
      const weakSubject = metrics.subjectMastery[0]?.subject || trackInfo.subjects[0] || 'Physics';
      const data = await fetchStudyBrief({
        examTrack: profile.examTrack,
        weakSubject,
        streak: profile.studyStreak,
        dueCards: metrics.totalCards,
        language: profile.tutorLanguage,
      });
      setBrief(data.brief);
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Could not fetch daily study brief.');
    } finally {
      setBriefLoading(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedStarterPack(uid);
    } finally {
      setSeeding(false);
    }
  };

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - metrics.goalPct / 100);

  return (
    <div className="space-y-8">
      {/* Greeting + Track Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {trackInfo.label}
            {daysUntilExam !== null && daysUntilExam >= 0 && (
              <>
                <span className="mx-1.5" aria-hidden="true">&middot;</span>
                <span className="tabular-nums">{daysUntilExam} days to exam</span>
              </>
            )}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {profile.displayName.split(' ')[0]}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="home-track-select" className="sr-only">
            Exam Track
          </label>
          <select
            id="home-track-select"
            value={profile.examTrack}
            onChange={(e) =>
              updateProfilePreferences(uid, { examTrack: e.target.value as UserProfile['examTrack'] })
            }
            className="h-10 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-white dark:bg-[#131D33] px-3 text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            {EXAM_TRACKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.short} — {t.label.split(' (')[0]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Starter Study Pack Prompt (only when user has zero data yet) */}
      {!profile.starterSeeded && attempts.length === 0 && decks.length === 0 && notes.length === 0 && tasks.length === 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border-2 border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/35 card-3d p-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Start faster with a synced starter kit
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Load 1 Physics formula deck, 2 high-yield revision notes, and today’s first study task directly into your cloud account.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="btn-3d btn-3d-primary inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            {seeding ? 'Loading...' : 'Load Starter Pack'}
          </button>
        </div>
      )}

      {/* 4 Compact Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Study Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {profile.studyStreak} <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">days</span>
          </p>
        </div>

        <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Quiz Accuracy</span>
            <Trophy className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {attempts.length > 0 ? `${metrics.avgAccuracy}%` : '—'}
          </p>
        </div>

        <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Questions Solved</span>
            <Target className="h-4 w-4 text-blue-600 dark:text-sky-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {profile.totalQuestionsAnswered}
          </p>
        </div>

        <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold">Study Time</span>
            <Layers className="h-4 w-4 text-blue-500 dark:text-sky-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {profile.totalStudyMinutes} <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">min</span>
          </p>
        </div>
      </div>

      {/* Main 2-column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Daily Progress + Quick Actions + Tasks */}
        <div className="lg:col-span-7 space-y-6">
          {/* Daily Goal Ring + AI Brief */}
          <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <div className="relative h-24 w-24 shrink-0">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                  <circle
                    cx="48"
                    cy="48"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    className="text-blue-100 dark:text-slate-800"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="text-blue-600 dark:text-sky-400 transition-all duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {metrics.goalPct}%
                  </span>
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Today’s study target
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                  {metrics.completedMinutesToday} of {profile.dailyGoalMinutes} min planned tasks completed
                  <span className="mx-1.5" aria-hidden="true">&middot;</span>
                  {metrics.doneToday}/{metrics.todayTasks.length} tasks done
                </p>

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('tutor')}
                    className="btn-3d btn-3d-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Ask AI Tutor
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('quizzes')}
                    className="btn-3d btn-3d-teal inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Start Quiz
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadBrief}
                    disabled={briefLoading}
                    className="btn-3d btn-3d-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${briefLoading ? 'animate-spin' : ''}`} />
                    {briefLoading ? 'Loading tip...' : 'Daily AI Brief'}
                  </button>
                </div>
              </div>
            </div>

            {briefError && (
              <p className="mt-4 pt-4 border-t border-blue-50 dark:border-slate-800 text-xs text-rose-600 dark:text-rose-400">
                {briefError}
              </p>
            )}
            {brief && (
              <div className="mt-4 pt-4 border-t border-blue-50 dark:border-slate-800">
                <p className="text-xs font-semibold text-blue-600 dark:text-sky-400">
                  Coach brief &middot; {profile.tutorLanguage === 'roman_urdu' ? 'Roman Urdu' : profile.tutorLanguage === 'urdu' ? 'Urdu' : 'English'}
                </p>
                <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {brief}
                </p>
              </div>
            )}
          </div>

          {/* Today's Tasks Preview */}
          <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Today’s study plan
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
              >
                Open Planner <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {metrics.todayTasks.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                No tasks scheduled for today yet. Add a task or generate a 5-day plan in the Study Planner.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-blue-50 dark:divide-slate-800">
                {metrics.todayTasks.slice(0, 5).map((task) => (
                  <li key={task.id} className="py-3 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(uid, task.id, !task.completed)}
                      aria-label={task.completed ? 'Mark task incomplete' : 'Mark task complete'}
                      className="mt-0.5 text-teal-600 dark:text-teal-400 shrink-0"
                    >
                      {task.completed ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5 text-slate-400 dark:text-slate-500" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {task.subject} &middot; {task.durationMinutes} min &middot; {task.priority} priority
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Recent Quizzes + Subject Mastery + Library Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Recent quizzes
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('quizzes')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
              >
                All Quizzes <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {attempts.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                Complete your first practice or AI-generated quiz to track accuracy by subject.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-blue-50 dark:divide-slate-800">
                {attempts.slice(0, 4).map((q) => (
                  <li key={q.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {q.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {q.subject} &middot; {q.correctCount}/{q.totalQuestions} correct &middot; {q.device}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                        q.accuracyPercent >= 75
                          ? 'text-teal-600 dark:text-teal-400'
                          : q.accuracyPercent >= 50
                          ? 'text-amber-500 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {q.accuracyPercent}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Subject accuracy
            </h2>
            {metrics.subjectMastery.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Accuracy bars appear once you submit quizzes across subjects.
              </p>
            ) : (
              <div className="mt-4 space-y-3.5">
                {metrics.subjectMastery.slice(0, 5).map((item) => (
                  <div key={item.subject}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.subject}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.avg}% ({item.quizzes})
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-blue-50 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          item.avg >= 75
                            ? 'bg-teal-500'
                            : item.avg >= 50
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${item.avg}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5 grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('flashcards')}
              className="text-left group"
            >
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-semibold">
                <Layers className="h-4 w-4 text-blue-600 dark:text-sky-400" />
                Flashcards
              </div>
              <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                {decks.length} <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">decks ({metrics.totalCards})</span>
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="text-left group border-l border-blue-100 dark:border-slate-800 pl-4"
            >
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-semibold">
                <BookMarked className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                Saved Notes
              </div>
              <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                {notes.length} <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">notes</span>
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
