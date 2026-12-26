import type { Timestamp } from 'firebase/firestore';

export type ExamTrack =
  | 'FBISE_MATRIC'
  | 'FBISE_HSSC'
  | 'CSS_PMS'
  | 'FPSC_NTS'
  | 'MDCAT_ECAT';

export type TutorLanguage = 'english' | 'roman_urdu' | 'urdu';
export type ThemePreference = 'light' | 'dark' | 'system';
export type DeviceType = 'web' | 'android';
export type PriorityLevel = 'low' | 'medium' | 'high';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type AppSection =
  | 'home'
  | 'tutor'
  | 'quizzes'
  | 'flashcards'
  | 'notes'
  | 'planner'
  | 'sync';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  photoURL: string;
  examTrack: ExamTrack;
  targetExamDate: string;
  dailyGoalMinutes: number;
  tutorLanguage: TutorLanguage;
  themePreference: ThemePreference;
  studyStreak: number;
  totalStudyMinutes: number;
  totalQuestionsAnswered: number;
  lastActiveDate: string;
  starterSeeded: boolean;
  lastDevice: DeviceType;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TutorSession {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  mode: 'tutor' | 'grader';
  messageCount: number;
  lastMessagePreview: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TutorMessage {
  id: string;
  ownerId: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  hasAttachment: boolean;
  device: DeviceType;
  createdAt: Timestamp | null;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizAttempt {
  id: string;
  ownerId: string;
  title: string;
  examTrack: ExamTrack;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  totalQuestions: number;
  correctCount: number;
  accuracyPercent: number;
  durationSeconds: number;
  questions: QuizQuestion[];
  selectedAnswers: number[];
  source: 'ai' | 'practice';
  device: DeviceType;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface FlashcardDeck {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  description: string;
  cardCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Flashcard {
  id: string;
  ownerId: string;
  deckId: string;
  front: string;
  back: string;
  hint: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StudyNote {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  content: string;
  tags: string[];
  pinned: boolean;
  device: DeviceType;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StudyTask {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  dueDate: string;
  durationMinutes: number;
  priority: PriorityLevel;
  completed: boolean;
  device: DeviceType;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GradedSubmission {
  id: string;
  ownerId: string;
  subject: string;
  questionPrompt: string;
  studentAnswer: string;
  maxMarks: number;
  awardedMarks: number;
  feedbackSummary: string;
  strengths: string[];
  improvements: string[];
  modelAnswer: string;
  device: DeviceType;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const EXAM_TRACKS: { id: ExamTrack; label: string; short: string; subjects: string[] }[] = [
  {
    id: 'FBISE_HSSC',
    label: 'FBISE HSSC (Class 11–12)',
    short: 'HSSC',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science', 'English', 'Pakistan Studies', 'Urdu'],
  },
  {
    id: 'FBISE_MATRIC',
    label: 'FBISE Matric (Class 9–10)',
    short: 'Matric',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science', 'English', 'Pakistan Studies', 'Islamiat'],
  },
  {
    id: 'CSS_PMS',
    label: 'CSS / PMS Competitive',
    short: 'CSS/PMS',
    subjects: ['English Essay', 'Current Affairs', 'Pakistan Affairs', 'Islamic Studies', 'International Relations', 'General Science'],
  },
  {
    id: 'FPSC_NTS',
    label: 'FPSC / NTS / PPSC',
    short: 'FPSC/NTS',
    subjects: ['General Knowledge', 'Analytical Reasoning', 'English', 'Pakistan Studies', 'Everyday Science', 'Computer Basics'],
  },
  {
    id: 'MDCAT_ECAT',
    label: 'MDCAT / ECAT Entry Test',
    short: 'MDCAT/ECAT',
    subjects: ['Biology', 'Chemistry', 'Physics', 'Mathematics', 'Logical Reasoning', 'English'],
  },
];

// Volumetric bounds mirrored directly from firebase-blueprint.json
export const FIELD_LIMITS = {
  displayName: 120,
  title: 160,
  deckTitle: 120,
  taskTitle: 180,
  subject: 80,
  topic: 120,
  description: 300,
  noteContent: 15000,
  messageContent: 12000,
  front: 800,
  back: 2000,
  hint: 400,
  questionPrompt: 2000,
  studentAnswer: 8000,
  feedbackSummary: 3000,
  modelAnswer: 6000,
  maxTags: 8,
  maxTagLen: 40,
} as const;

export const ASSETS = {
  heroStudy: '/src/assets/images/teen_hero_study_1798274273116.jpg',
  tutorVisual: '/src/assets/images/teen_tutor_science_1798274272568.jpg',
  flashcardsVisual: '/src/assets/images/teen_flashcards_desk_1798274271815.jpg',
  syncDevices: '/src/assets/images/teen_sync_setup_1798274273786.jpg',
} as const;

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateOffsetISO(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTrackInfo(track: ExamTrack) {
  return EXAM_TRACKS.find((t) => t.id === track) ?? EXAM_TRACKS[0];
}

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}
