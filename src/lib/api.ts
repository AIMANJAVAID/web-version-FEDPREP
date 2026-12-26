import type { DifficultyLevel, ExamTrack, PriorityLevel, QuizQuestion, TutorLanguage } from '../types/fedprep';

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export function askTutor(params: {
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  message: string;
  subject: string;
  examTrack: ExamTrack;
  language: TutorLanguage;
  imageBase64?: string;
  imageMimeType?: string;
}) {
  return postJson<{ reply: string }>('/api/gemini/tutor', params);
}

export function gradeAnswer(params: {
  subject: string;
  examTrack: ExamTrack;
  questionPrompt: string;
  studentAnswer: string;
  maxMarks: number;
  language: TutorLanguage;
}) {
  return postJson<{
    maxMarks: number;
    awardedMarks: number;
    feedbackSummary: string;
    strengths: string[];
    improvements: string[];
    modelAnswer: string;
  }>('/api/gemini/grade', params);
}

export function generateAiQuiz(params: {
  examTrack: ExamTrack;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  count: number;
}) {
  return postJson<{ title: string; questions: QuizQuestion[] }>('/api/gemini/generate-quiz', params);
}

export function generateAiFlashcards(params: {
  examTrack: ExamTrack;
  subject: string;
  topic: string;
  count: number;
}) {
  return postJson<{ cards: Array<{ front: string; back: string; hint: string }> }>(
    '/api/gemini/generate-flashcards',
    params
  );
}

export function summarizeNote(params: {
  title: string;
  content: string;
  subject: string;
  language: TutorLanguage;
}) {
  return postJson<{ summary: string }>('/api/gemini/summarize-note', params);
}

export function generateAiStudyPlan(params: {
  examTrack: ExamTrack;
  subjects: string[];
  dailyMinutes: number;
  days: number;
}) {
  return postJson<{
    tasks: Array<{
      title: string;
      subject: string;
      dayOffset: number;
      durationMinutes: number;
      priority: PriorityLevel;
    }>;
  }>('/api/gemini/generate-plan', params);
}

export function fetchStudyBrief(params: {
  examTrack: ExamTrack;
  weakSubject: string;
  streak: number;
  dueCards: number;
  language: TutorLanguage;
}) {
  return postJson<{ brief: string }>('/api/gemini/study-brief', params);
}
