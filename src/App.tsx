import React, { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  BookMarked,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Home,
  Layers,
  MessageSquare,
  Moon,
  RefreshCw,
  Settings,
  Sun,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from './lib/firebase';
import { collectionRef, ensureUserProfile } from './lib/firestoreSync';
import type {
  AppSection,
  FlashcardDeck,
  GradedSubmission,
  QuizAttempt,
  StudyNote,
  StudyTask,
  TutorSession,
  UserProfile,
} from './types/fedprep';
import { AuthGate } from './components/AuthGate';
import { HomeView } from './components/HomeView';
import { TutorView } from './components/TutorView';
import { QuizzesView } from './components/QuizzesView';
import { FlashcardsView } from './components/FlashcardsView';
import { NotesView } from './components/NotesView';
import { PlannerView } from './components/PlannerView';
import { SyncView } from './components/SyncView';

const NAV_ITEMS: { id: AppSection; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Dashboard', short: 'Home', icon: Home },
  { id: 'tutor', label: 'AI Tutor', short: 'Tutor', icon: MessageSquare },
  { id: 'quizzes', label: 'Mock Quizzes', short: 'Quizzes', icon: ClipboardList },
  { id: 'flashcards', label: 'Flashcards', short: 'Cards', icon: Layers },
  { id: 'notes', label: 'Notes Library', short: 'Notes', icon: BookMarked },
  { id: 'planner', label: 'Study Planner', short: 'Planner', icon: CalendarDays },
  { id: 'sync', label: 'Sync & Settings', short: 'Sync', icon: Settings },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [section, setSection] = useState<AppSection>('home');
  const [moreOpen, setMoreOpen] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    try {
      return window.localStorage.getItem('fedprep_theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Live Firestore state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [sessions, setSessions] = useState<TutorSession[]>([]);
  const [submissions, setSubmissions] = useState<GradedSubmission[]>([]);
  const [lastSyncAt, setLastSyncAt] = useState('');

  // Apply .dark class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem('fedprep_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Startup Firestore connectivity test + Auth state listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const ensured = await ensureUserProfile(nextUser);
          setProfile(ensured);
          if (ensured.themePreference === 'dark') setIsDark(true);
          if (ensured.themePreference === 'light') setIsDark(false);
        } catch (err) {
          console.error('Failed to ensure user profile:', err);
          setAuthError('Could not initialize your cloud profile. Please try again.');
        }
      } else {
        setProfile(null);
        setAttempts([]);
        setDecks([]);
        setNotes([]);
        setTasks([]);
        setSessions([]);
        setSubmissions([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;
  const profileReady = Boolean(profile);

  // Real-time Firestore listeners (only after authReady + user profile exists)
  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;

    const markSynced = () => {
      setLastSyncAt(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
    };

    const unsubs = [
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
            markSynced();
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
      ),
      onSnapshot(
        query(collectionRef(uid, 'quizAttempts'), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(40)),
        (snap) => {
          setAttempts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) })));
          markSynced();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/quizAttempts`)
      ),
      onSnapshot(
        query(collectionRef(uid, 'flashcardDecks'), where('ownerId', '==', uid), orderBy('updatedAt', 'desc'), limit(40)),
        (snap) => {
          setDecks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FlashcardDeck, 'id'>) })));
          markSynced();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/flashcardDecks`)
      ),
      onSnapshot(
        query(collectionRef(uid, 'notes'), where('ownerId', '==', uid), orderBy('updatedAt', 'desc'), limit(60)),
        (snap) => {
          setNotes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyNote, 'id'>) })));
          markSynced();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/notes`)
      ),
      onSnapshot(
        query(collectionRef(uid, 'studyTasks'), where('ownerId', '==', uid), orderBy('dueDate', 'asc'), limit(80)),
        (snap) => {
          setTasks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyTask, 'id'>) })));
          markSynced();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/studyTasks`)
      ),
      onSnapshot(
        query(collectionRef(uid, 'tutorSessions'), where('ownerId', '==', uid), orderBy('updatedAt', 'desc'), limit(30)),
        (snap) => {
          setSessions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TutorSession, 'id'>) })));
          markSynced();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/tutorSessions`)
      ),
      onSnapshot(
        query(collectionRef(uid, 'gradedSubmissions'), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(20)),
        (snap) => {
          setSubmissions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradedSubmission, 'id'>) })));
          markSynced();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/gradedSubmissions`)
      ),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, profileReady]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSection('home');
  };

  const handleToggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  const navigate = (next: AppSection) => {
    setSection(next);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F2F6FF] dark:bg-[#0B1221]">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600 dark:text-slate-300">
          <RefreshCw className="h-4 w-4 animate-spin text-blue-600 dark:text-sky-400" />
          <span>Loading FEDPREP AI...</span>
        </div>
      </div>
    );
  }

  if (!user || !profile || !uid) {
    return (
      <AuthGate
        onSignIn={handleSignIn}
        loading={authLoading}
        error={authError}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-[#F2F6FF] text-slate-900 dark:bg-[#0B1221] dark:text-slate-100 flex">
      {/* Desktop Left Rail Sidebar */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:fixed md:inset-y-0 border-r border-blue-100 dark:border-slate-800 bg-white dark:bg-[#131D33]">
        <div className="h-16 px-6 flex items-center border-b border-blue-50 dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="font-display text-xl font-bold tracking-tight text-blue-700 dark:text-sky-400 whitespace-nowrap shrink-0"
          >
            FEDPREP AI
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full h-11 flex items-center gap-3 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 ${
                  active
                    ? 'btn-3d btn-3d-primary'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800/70 hover:text-blue-700 dark:hover:text-sky-300 transition-colors'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-blue-50 dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigate('sync')}
            className="w-full flex items-center gap-3 text-left rounded-xl p-2 hover:bg-blue-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover shrink-0 border-2 border-blue-200 dark:border-slate-700"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                {profile.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {profile.displayName}
              </p>
              <p className="text-[11px] font-medium text-teal-600 dark:text-teal-400 truncate flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                Synced {lastSyncAt ? `· ${lastSyncAt}` : ''}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-60 flex flex-col min-w-0">
        {/* Compact Top Header (48px mobile / 64px desktop) */}
        <header className="sticky top-0 z-20 h-12 md:h-16 border-b border-blue-100/90 dark:border-slate-800 bg-[#F2F6FF]/90 dark:bg-[#0B1221]/90 backdrop-blur-md">
          <div className="h-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="md:hidden font-display text-base font-bold tracking-tight text-blue-700 dark:text-sky-400 whitespace-nowrap shrink-0">
                FEDPREP AI
              </span>
              <span className="hidden md:inline text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                {activeNavLabel}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label="Toggle color theme"
                className="btn-3d btn-3d-secondary flex h-9 w-9 items-center justify-center rounded-xl"
              >
                {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-blue-600" />}
              </button>
              <button
                type="button"
                onClick={() => navigate('tutor')}
                className="hidden sm:inline-flex btn-3d btn-3d-primary h-9 items-center rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Ask Tutor
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:py-8 md:pb-12">
          {section === 'home' && (
            <HomeView
              uid={uid}
              profile={profile}
              attempts={attempts}
              decks={decks}
              notes={notes}
              tasks={tasks}
              onNavigate={navigate}
            />
          )}
          {section === 'tutor' && (
            <TutorView
              uid={uid}
              profile={profile}
              sessions={sessions}
              submissions={submissions}
            />
          )}
          {section === 'quizzes' && (
            <QuizzesView uid={uid} profile={profile} attempts={attempts} />
          )}
          {section === 'flashcards' && (
            <FlashcardsView uid={uid} profile={profile} decks={decks} />
          )}
          {section === 'notes' && (
            <NotesView uid={uid} profile={profile} notes={notes} />
          )}
          {section === 'planner' && (
            <PlannerView uid={uid} profile={profile} tasks={tasks} />
          )}
          {section === 'sync' && (
            <SyncView
              uid={uid}
              profile={profile}
              lastSyncAt={lastSyncAt}
              attempts={attempts}
              decks={decks}
              notes={notes}
              tasks={tasks}
              sessions={sessions}
              submissions={submissions}
              isDark={isDark}
              onToggleTheme={handleToggleTheme}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Sheet for More (Notes / Planner / Sync) */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white dark:bg-[#131D33] border-t-2 border-blue-100 dark:border-slate-700 p-5 space-y-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
            {(['notes', 'planner', 'sync'] as AppSection[]).map((id) => {
              const item = NAV_ITEMS.find((n) => n.id === id)!;
              const Icon = item.icon;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  className={`w-full min-h-[48px] flex items-center gap-3 rounded-xl px-4 text-sm font-semibold ${
                    section === id
                      ? 'btn-3d btn-3d-primary'
                      : 'btn-3d btn-3d-secondary'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation (56px height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 border-t border-blue-100 dark:border-slate-800 bg-white/95 dark:bg-[#131D33]/95 backdrop-blur-md grid grid-cols-5 items-center"
      >
        {(['home', 'tutor', 'quizzes', 'flashcards'] as AppSection[]).map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id)!;
          const Icon = item.icon;
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                active ? 'text-blue-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.short}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
            ['notes', 'planner', 'sync'].includes(section) || moreOpen
              ? 'text-blue-600 dark:text-sky-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Settings className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
