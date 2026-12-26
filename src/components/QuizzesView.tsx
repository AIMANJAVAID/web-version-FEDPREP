import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  type DifficultyLevel,
  getTrackInfo,
  type QuizAttempt,
  type QuizQuestion,
  type UserProfile,
} from '../types/fedprep';
import { generateAiQuiz } from '../lib/api';
import { PRACTICE_QUIZZES } from '../lib/starterContent';
import {
  deleteQuizAttempt,
  recordStudyProgress,
  saveQuizAttempt,
} from '../lib/firestoreSync';

interface QuizzesViewProps {
  uid: string;
  profile: UserProfile;
  attempts: QuizAttempt[];
}

interface ActiveQuiz {
  title: string;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  source: 'ai' | 'practice';
  questions: QuizQuestion[];
}

export const QuizzesView: React.FC<QuizzesViewProps> = ({ uid, profile, attempts }) => {
  const trackInfo = getTrackInfo(profile.examTrack);
  const [subject, setSubject] = useState(trackInfo.subjects[0] || 'Physics');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [count, setCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeQuiz, setActiveQuiz] = useState<ActiveQuiz | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [submittedResult, setSubmittedResult] = useState<{
    correctCount: number;
    accuracyPercent: number;
    quiz: ActiveQuiz;
    selected: number[];
    durationSeconds: number;
  } | null>(null);

  useEffect(() => {
    if (!trackInfo.subjects.includes(subject)) {
      setSubject(trackInfo.subjects[0] || 'Physics');
    }
  }, [trackInfo.subjects, subject]);

  useEffect(() => {
    if (!activeQuiz || submittedResult) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [activeQuiz, submittedResult]);

  const startQuiz = (quiz: ActiveQuiz) => {
    setActiveQuiz(quiz);
    setCurrentIdx(0);
    setAnswers(new Array(quiz.questions.length).fill(-1));
    setElapsedSec(0);
    setSubmittedResult(null);
    setError(null);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating) return;
    setGenerating(true);
    setError(null);
    try {
      const data = await generateAiQuiz({
        examTrack: profile.examTrack,
        subject,
        topic: topic.trim() || 'High-Yield Syllabus Mix',
        difficulty,
        count,
      });
      startQuiz({
        title: data.title,
        subject,
        topic: topic.trim() || 'High-Yield Syllabus Mix',
        difficulty,
        source: 'ai',
        questions: data.questions,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quiz generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    const normalizedAnswers = answers.map((a) => (a === -1 ? -1 : a));
    const saved = await saveQuizAttempt({
      uid,
      title: activeQuiz.title,
      examTrack: profile.examTrack,
      subject: activeQuiz.subject,
      topic: activeQuiz.topic,
      difficulty: activeQuiz.difficulty,
      questions: activeQuiz.questions,
      selectedAnswers: normalizedAnswers,
      durationSeconds: elapsedSec,
      source: activeQuiz.source,
    });

    await recordStudyProgress(uid, profile, {
      addQuestions: activeQuiz.questions.length,
      addMinutes: Math.max(1, Math.round(elapsedSec / 60)),
    });

    setSubmittedResult({
      correctCount: saved.correctCount,
      accuracyPercent: saved.accuracyPercent,
      quiz: activeQuiz,
      selected: normalizedAnswers,
      durationSeconds: elapsedSec,
    });
  };

  const formatTime = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Active Quiz Taking View
  if (activeQuiz && !submittedResult) {
    const q = activeQuiz.questions[currentIdx];
    const answeredCount = answers.filter((a) => a !== -1).length;
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeQuiz.subject} &middot; {activeQuiz.difficulty} &middot; Question {currentIdx + 1} of {activeQuiz.questions.length}
            </p>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white truncate">
              {activeQuiz.title}
            </h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <Clock className="h-4 w-4 text-blue-600 dark:text-sky-400" />
              {formatTime(elapsedSec)}
            </span>
            <button
              type="button"
              onClick={() => setActiveQuiz(null)}
              className="btn-3d btn-3d-secondary rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              Exit
            </button>
          </div>
        </div>

        {/* Question Navigator Strip */}
        <div className="flex flex-wrap gap-2">
          {activeQuiz.questions.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCurrentIdx(i)}
              className={`h-9 w-9 rounded-xl text-xs font-mono font-bold tabular-nums btn-3d ${
                i === currentIdx
                  ? 'btn-3d-primary'
                  : answers[i] !== -1
                  ? 'btn-3d-teal'
                  : 'btn-3d-secondary'
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>

        {/* Question Card */}
        <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 sm:p-8 space-y-6">
          <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white leading-relaxed">
            {q.question}
          </p>

          <div className="space-y-3">
            {q.options.map((opt, oi) => {
              const selected = answers[currentIdx] === oi;
              return (
                <button
                  key={oi}
                  type="button"
                  onClick={() => {
                    const next = [...answers];
                    next[currentIdx] = oi;
                    setAnswers(next);
                  }}
                  className={`w-full min-h-[50px] flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium ${
                    selected
                      ? 'choice-3d-selected text-slate-900 dark:text-white'
                      : 'choice-3d bg-white dark:bg-[#0F172A]/80 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                      selected
                        ? 'bg-blue-600 text-white'
                        : 'bg-blue-50 dark:bg-slate-800 text-blue-700 dark:text-sky-300'
                    }`}
                  >
                    {String.fromCharCode(65 + oi)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-blue-50 dark:border-slate-800">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="btn-3d btn-3d-secondary rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Previous
            </button>

            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {answeredCount}/{activeQuiz.questions.length} answered
            </span>

            {currentIdx < activeQuiz.questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(activeQuiz.questions.length - 1, i + 1))}
                className="btn-3d btn-3d-primary rounded-xl px-5 py-2 text-xs font-semibold"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmitQuiz}
                className="btn-3d btn-3d-teal rounded-xl px-5 py-2 text-xs font-bold"
              >
                Submit Quiz
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Review Result View
  if (submittedResult) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {submittedResult.quiz.subject} &middot; Completed in {formatTime(submittedResult.durationSeconds)} &middot; Synced to cloud
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
              {submittedResult.quiz.title}
            </h1>
          </div>
          <div className="text-left sm:text-right">
            <p className="font-mono text-3xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">
              {submittedResult.accuracyPercent}%
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {submittedResult.correctCount} of {submittedResult.quiz.questions.length} correct
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {submittedResult.quiz.questions.map((q, idx) => {
            const chosen = submittedResult.selected[idx];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={idx}
                className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5 space-y-2.5"
              >
                <div className="flex items-start gap-2.5">
                  {isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {idx + 1}. {q.question}
                  </p>
                </div>
                <p className="pl-6 text-xs text-slate-600 dark:text-slate-400">
                  Your answer:{' '}
                  <span className={isCorrect ? 'text-teal-600 dark:text-teal-400 font-semibold' : 'text-rose-600 dark:text-rose-400 font-semibold'}>
                    {chosen >= 0 ? q.options[chosen] : 'Skipped'}
                  </span>
                  {!isCorrect && (
                    <>
                      {' '}&middot; Correct:{' '}
                      <span className="text-teal-600 dark:text-teal-400 font-semibold">
                        {q.options[q.correctIndex]}
                      </span>
                    </>
                  )}
                </p>
                <p className="pl-6 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {q.explanation}
                </p>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveQuiz(null);
            setSubmittedResult(null);
          }}
          className="btn-3d btn-3d-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
        >
          <RotateCcw className="h-4 w-4" />
          Back to Quizzes
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Mock Quizzes &amp; Past-Paper Practice
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Generate custom MCQ tests or launch curated practice sets. Every score syncs with Android.
        </p>
      </div>

      {/* AI Quiz Generator Card */}
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 space-y-5"
      >
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Generate an AI mock quiz
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="quiz-subject" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Subject
            </label>
            <select
              id="quiz-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-10 w-full rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
            >
              {trackInfo.subjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="quiz-topic" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Chapter / Topic
            </label>
            <input
              id="quiz-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Thermodynamics"
              className="h-10 w-full rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
            />
          </div>

          <div>
            <label htmlFor="quiz-difficulty" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Difficulty
            </label>
            <select
              id="quiz-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              className="h-10 w-full rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          <div>
            <label htmlFor="quiz-count" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Questions
            </label>
            <select
              id="quiz-count"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="h-10 w-full rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
            >
              <option value={5}>5 MCQs</option>
              <option value={10}>10 MCQs</option>
              <option value={15}>15 MCQs</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={generating}
            className="btn-3d btn-3d-primary inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold"
          >
            <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating quiz...' : 'Generate & Start Quiz'}
          </button>
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
      </form>

      {/* Curated Practice Sets */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Quick practice sets
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PRACTICE_QUIZZES.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs font-medium text-blue-600 dark:text-sky-400">
                  {p.subject} &middot; {p.questions.length} MCQs &middot; {p.difficulty}
                </p>
                <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-white">
                  {p.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {p.topic}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  startQuiz({
                    title: p.title,
                    subject: p.subject,
                    topic: p.topic,
                    difficulty: p.difficulty,
                    source: 'practice',
                    questions: p.questions,
                  })
                }
                className="btn-3d btn-3d-teal inline-flex h-9 w-fit items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                Start Practice
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Attempt History */}
      <section className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Synced quiz history
        </h2>
        {attempts.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            No completed attempts yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-blue-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Quiz</th>
                  <th className="py-2.5 pr-4 font-semibold">Subject</th>
                  <th className="py-2.5 pr-4 font-semibold">Score</th>
                  <th className="py-2.5 pr-4 font-semibold">Time</th>
                  <th className="py-2.5 pr-4 font-semibold">Device</th>
                  <th className="py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50 dark:divide-slate-800">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() =>
                          setSubmittedResult({
                            correctCount: a.correctCount,
                            accuracyPercent: a.accuracyPercent,
                            quiz: {
                              title: a.title,
                              subject: a.subject,
                              topic: a.topic,
                              difficulty: a.difficulty,
                              source: a.source,
                              questions: a.questions,
                            },
                            selected: a.selectedAnswers,
                            durationSeconds: a.durationSeconds,
                          })
                        }
                        className="font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-sky-400 text-left"
                      >
                        {a.title}
                      </button>
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">{a.subject}</td>
                    <td className="py-3 pr-4 font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          a.accuracyPercent >= 75
                            ? 'text-teal-600 dark:text-teal-400 font-bold'
                            : a.accuracyPercent >= 50
                            ? 'text-amber-500 dark:text-amber-400 font-bold'
                            : 'text-rose-600 dark:text-rose-400 font-bold'
                        }
                      >
                        {a.accuracyPercent}%
                      </span>{' '}
                      <span className="text-xs text-slate-400">
                        ({a.correctCount}/{a.totalQuestions})
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {formatTime(a.durationSeconds)}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400 capitalize whitespace-nowrap">
                      {a.device}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        aria-label="Delete quiz attempt"
                        onClick={() => deleteQuizAttempt(uid, a.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
