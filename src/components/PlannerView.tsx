import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import {
  getDateOffsetISO,
  getTodayISO,
  getTrackInfo,
  type PriorityLevel,
  type StudyTask,
  type UserProfile,
} from '../types/fedprep';
import { generateAiStudyPlan } from '../lib/api';
import {
  createBatchStudyTasks,
  createStudyTask,
  deleteStudyTask,
  recordStudyProgress,
  toggleTaskComplete,
} from '../lib/firestoreSync';

interface PlannerViewProps {
  uid: string;
  profile: UserProfile;
  tasks: StudyTask[];
}

export const PlannerView: React.FC<PlannerViewProps> = ({ uid, profile, tasks }) => {
  const trackInfo = getTrackInfo(profile.examTrack);
  const today = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(today);

  // Add task state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(trackInfo.subjects[0] || 'Physics');
  const [duration, setDuration] = useState(40);
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [adding, setAdding] = useState(false);

  // AI Plan generator
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  // Focus timer (Pomodoro)
  const [presetMin, setPresetMin] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  const dateStrip = useMemo(() => {
    const days = [];
    for (let i = -1; i <= 6; i++) {
      const iso = getDateOffsetISO(i);
      const d = new Date(iso + 'T00:00:00');
      days.push({
        iso,
        weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
      });
    }
    return days;
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          recordStudyProgress(uid, profile, { addMinutes: presetMin });
          return presetMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetMin, uid, profile]);

  const tasksForDate = useMemo(
    () => tasks.filter((t) => t.dueDate === selectedDate),
    [tasks, selectedDate]
  );

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || adding) return;
    setAdding(true);
    try {
      await createStudyTask({
        uid,
        title: title.trim(),
        subject,
        dueDate: selectedDate,
        durationMinutes: duration,
        priority,
      });
      setTitle('');
    } finally {
      setAdding(false);
    }
  };

  const handleGeneratePlan = async () => {
    if (generatingPlan) return;
    setGeneratingPlan(true);
    setPlanError(null);
    try {
      const { tasks: aiTasks } = await generateAiStudyPlan({
        examTrack: profile.examTrack,
        subjects: trackInfo.subjects.slice(0, 5),
        dailyMinutes: profile.dailyGoalMinutes,
        days: 5,
      });
      if (aiTasks.length > 0) {
        await createBatchStudyTasks(
          uid,
          aiTasks.map((t) => ({
            title: t.title,
            subject: t.subject,
            dueDate: getDateOffsetISO(t.dayOffset),
            durationMinutes: t.durationMinutes,
            priority: t.priority,
          }))
        );
      }
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Failed to generate AI plan.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  const timerDisplay = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Study Planner &amp; Focus Timer
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Schedule tasks and log focus minutes synced with your Android app.
          </p>
        </div>

        <button
          type="button"
          disabled={generatingPlan}
          onClick={handleGeneratePlan}
          className="btn-3d btn-3d-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold w-fit"
        >
          <RefreshCw className={`h-4 w-4 ${generatingPlan ? 'animate-spin' : ''}`} />
          {generatingPlan ? 'Building plan...' : 'Generate 5-Day AI Plan'}
        </button>
      </div>

      {planError && <p className="text-xs text-rose-600 dark:text-rose-400">{planError}</p>}

      {/* Horizontal Date Scroller */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
        {dateStrip.map((d) => {
          const active = d.iso === selectedDate;
          const count = tasks.filter((t) => t.dueDate === d.iso && !t.completed).length;
          return (
            <button
              key={d.iso}
              type="button"
              onClick={() => setSelectedDate(d.iso)}
              className={`min-w-[68px] shrink-0 rounded-xl px-3 py-2.5 text-center btn-3d ${
                active ? 'btn-3d-primary' : 'btn-3d-secondary'
              }`}
            >
              <span className="block text-[11px] opacity-80">{d.weekday}</span>
              <span className="block font-mono text-base font-semibold tabular-nums mt-0.5">
                {d.dayNum}
              </span>
              <span className="block text-[10px] opacity-75 tabular-nums mt-0.5">
                {d.iso === today ? 'Today' : count > 0 ? `${count} due` : '—'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tasks Column */}
        <div className="lg:col-span-8 space-y-5">
          <form
            onSubmit={handleAddTask}
            className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5 space-y-3"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Add a task for ${selectedDate}...`}
              className="h-10 w-full rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="h-9 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-2.5 text-xs font-medium text-slate-900 dark:text-white"
              >
                {trackInfo.subjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="number"
                min={5}
                max={240}
                value={duration}
                onChange={(e) => setDuration(Math.min(240, Math.max(5, Number(e.target.value) || 30)))}
                aria-label="Duration minutes"
                className="h-9 w-20 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-2.5 text-xs font-mono text-slate-900 dark:text-white tabular-nums"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">min</span>
              <select
                aria-label="Priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="h-9 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-2.5 text-xs font-medium text-slate-900 dark:text-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              <button
                type="submit"
                disabled={adding || !title.trim()}
                className="ml-auto btn-3d btn-3d-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Task
              </button>
            </div>
          </form>

          <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Tasks for {selectedDate}
            </h2>
            {tasksForDate.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                No tasks scheduled for this date.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-blue-50 dark:divide-slate-800">
                {tasksForDate.map((t) => (
                  <li key={t.id} className="py-3 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(uid, t.id, !t.completed)}
                      aria-label={t.completed ? 'Mark incomplete' : 'Mark complete'}
                      className="mt-0.5 text-teal-600 dark:text-teal-400 shrink-0"
                    >
                      {t.completed ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5 text-slate-400" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${t.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {t.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {t.subject} &middot; {t.durationMinutes} min &middot; {t.priority} priority &middot; {t.device}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Delete task"
                      onClick={() => deleteStudyTask(uid, t.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Pomodoro Focus Timer */}
        <div className="lg:col-span-4 rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 text-center space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Focus Timer
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Completed sessions log automatically to your cloud profile.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[15, 25, 50].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setRunning(false);
                  setPresetMin(m);
                  setSecondsLeft(m * 60);
                }}
                className={`py-2 text-xs font-bold rounded-xl tabular-nums btn-3d ${
                  presetMin === m ? 'btn-3d-primary' : 'btn-3d-secondary'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>

          <p className="font-mono text-5xl font-bold tracking-tight text-blue-700 dark:text-sky-400 tabular-nums py-2">
            {timerDisplay}
          </p>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="btn-3d btn-3d-teal inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-bold"
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {running ? 'Pause' : 'Start Focus'}
            </button>
            <button
              type="button"
              aria-label="Reset timer"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(presetMin * 60);
              }}
              className="btn-3d btn-3d-secondary flex h-11 w-11 items-center justify-center rounded-xl"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
