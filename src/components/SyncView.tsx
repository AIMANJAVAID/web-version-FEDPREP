import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  LogOut,
  Moon,
  RefreshCw,
  Smartphone,
  Sun,
} from 'lucide-react';
import {
  EXAM_TRACKS,
  type FlashcardDeck,
  type GradedSubmission,
  type QuizAttempt,
  type StudyNote,
  type StudyTask,
  type ThemePreference,
  type TutorLanguage,
  type TutorSession,
  type UserProfile,
} from '../types/fedprep';
import { FIREBASE_SYNC_INFO } from '../lib/firebase';
import { updateProfilePreferences } from '../lib/firestoreSync';

interface SyncViewProps {
  uid: string;
  profile: UserProfile;
  lastSyncAt: string;
  attempts: QuizAttempt[];
  decks: FlashcardDeck[];
  notes: StudyNote[];
  tasks: StudyTask[];
  sessions: TutorSession[];
  submissions: GradedSubmission[];
  isDark: boolean;
  onToggleTheme: () => void;
  onSignOut: () => Promise<void>;
}

export const SyncView: React.FC<SyncViewProps> = ({
  uid,
  profile,
  lastSyncAt,
  attempts,
  decks,
  notes,
  tasks,
  sessions,
  submissions,
  isDark,
  onToggleTheme,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [examTrack, setExamTrack] = useState(profile.examTrack);
  const [targetExamDate, setTargetExamDate] = useState(profile.targetExamDate);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(profile.dailyGoalMinutes);
  const [tutorLanguage, setTutorLanguage] = useState<TutorLanguage>(profile.tutorLanguage);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await updateProfilePreferences(uid, {
        displayName: displayName.trim() || profile.displayName,
        examTrack,
        targetExamDate,
        dailyGoalMinutes,
        tutorLanguage,
        themePreference: (isDark ? 'dark' : 'light') as ThemePreference,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      accountUid: uid,
      profile,
      quizAttempts: attempts,
      flashcardDecks: decks,
      notes,
      studyTasks: tasks,
      tutorSessions: sessions,
      gradedSubmissions: submissions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fedprep-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kotlinSnippet = `// FEDPREP AI Android App (Kotlin) — Connect to same Firestore DB
val db = FirebaseFirestore.getInstance("${FIREBASE_SYNC_INFO.firestoreDatabaseId}")
val uid = FirebaseAuth.getInstance().currentUser!!.uid

// Listen to synced tasks, notes, decks & quizzes in real time
db.collection("users").document(uid)
  .collection("studyTasks")
  .whereEqualTo("ownerId", uid)
  .addSnapshotListener { snap, _ ->
    // Updates appear instantly on both Android and Web
  }`;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sync &amp; Settings
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Manage study preferences and link your FEDPREP AI Android app to this database.
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="btn-3d btn-3d-secondary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold w-fit"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Preferences Form */}
        <form
          onSubmit={handleSavePrefs}
          className="lg:col-span-6 rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Learner profile
            </h2>
            <button
              type="button"
              onClick={onToggleTheme}
              className="btn-3d btn-3d-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              {isDark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-blue-600" />}
              {isDark ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="pref-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Display Name
              </label>
              <input
                id="pref-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-10 w-full rounded-xl border border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <div>
              <label htmlFor="pref-track" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Active Exam Track
              </label>
              <select
                id="pref-track"
                value={examTrack}
                onChange={(e) => setExamTrack(e.target.value as UserProfile['examTrack'])}
                className="h-10 w-full rounded-xl border border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                {EXAM_TRACKS.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-date" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Target Exam Date
                </label>
                <input
                  id="pref-date"
                  type="date"
                  value={targetExamDate}
                  onChange={(e) => setTargetExamDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <div>
                <label htmlFor="pref-goal" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Daily Goal (minutes)
                </label>
                <input
                  id="pref-goal"
                  type="number"
                  min={10}
                  max={600}
                  value={dailyGoalMinutes}
                  onChange={(e) => setDailyGoalMinutes(Math.min(600, Math.max(10, Number(e.target.value) || 60)))}
                  className="h-10 w-full rounded-xl border border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm font-mono text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pref-lang" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                AI Tutor Language
              </label>
              <select
                id="pref-lang"
                value={tutorLanguage}
                onChange={(e) => setTutorLanguage(e.target.value as TutorLanguage)}
                className="h-10 w-full rounded-xl border border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                <option value="english">English</option>
                <option value="roman_urdu">Roman Urdu</option>
                <option value="urdu">Urdu</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-blue-50 dark:border-slate-800">
            <button
              type="button"
              onClick={handleExport}
              className="btn-3d btn-3d-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>

            <div className="flex items-center gap-3">
              {savedNotice && (
                <span className="text-xs text-teal-600 dark:text-teal-400 font-semibold">
                  Saved &amp; synced
                </span>
              )}
              <button
                type="submit"
                disabled={saving}
                className="btn-3d btn-3d-primary inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-bold"
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </form>

        {/* Android ↔ Web Sync Bridge */}
        <div className="lg:col-span-6 rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 space-y-5">
          <div className="flex items-center gap-2.5 text-blue-600 dark:text-sky-400">
            <Smartphone className="h-5 w-5" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Android &harr; Web sync bridge
            </h2>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Connect your existing FEDPREP AI Android app to the same Firebase project, Firestore database ID, and Google Sign-In account below for live two-way sync.
          </p>

          <div className="divide-y divide-blue-50 dark:divide-slate-800 border-t border-b border-blue-50 dark:border-slate-800 text-xs">
            {[
              { label: 'Signed-in Account', value: profile.email, key: 'email' },
              { label: 'User UID', value: uid, key: 'uid' },
              { label: 'Firebase Project ID', value: FIREBASE_SYNC_INFO.projectId, key: 'pid' },
              { label: 'Firestore Database ID', value: FIREBASE_SYNC_INFO.firestoreDatabaseId, key: 'dbid' },
            ].map((row) => (
              <div key={row.key} className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">{row.label}</span>
                <div className="flex items-center gap-2 min-w-0">
                  <code className="font-mono text-slate-900 dark:text-slate-100 truncate">
                    {row.value}
                  </code>
                  <button
                    type="button"
                    aria-label={`Copy ${row.label}`}
                    onClick={() => copyText(row.key, row.value)}
                    className="p-1 text-slate-400 hover:text-blue-600 dark:hover:text-sky-400 shrink-0"
                  >
                    {copiedKey === row.key ? <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Kotlin Android Listener Snippet
              </span>
              <button
                type="button"
                onClick={() => copyText('kotlin', kotlinSnippet)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline"
              >
                {copiedKey === 'kotlin' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'kotlin' ? 'Copied' : 'Copy snippet'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-sky-100">
              {kotlinSnippet}
            </pre>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <RefreshCw className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              Last synced: {lastSyncAt || 'Just now'}
            </span>
            <span className="tabular-nums">
              {attempts.length} quizzes &middot; {decks.length} decks &middot; {notes.length} notes &middot; {tasks.length} tasks
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
