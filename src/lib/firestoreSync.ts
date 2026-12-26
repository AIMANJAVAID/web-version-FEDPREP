import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, safeId } from './firebase';
import { STARTER_DECK, STARTER_NOTES } from './starterContent';
import {
  clampStr,
  type DifficultyLevel,
  type ExamTrack,
  FIELD_LIMITS,
  getDateOffsetISO,
  getTodayISO,
  type PriorityLevel,
  type QuizQuestion,
  type ThemePreference,
  type TutorLanguage,
  type UserProfile,
} from '../types/fedprep';

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const today = getTodayISO();
    const initial: Record<string, unknown> = {
      ownerId: user.uid,
      displayName: clampStr(user.displayName || 'FEDPREP Student', FIELD_LIMITS.displayName),
      email: clampStr(user.email || '', 160),
      photoURL: (user.photoURL || '').slice(0, 500),
      examTrack: 'FBISE_HSSC' as ExamTrack,
      targetExamDate: getDateOffsetISO(90),
      dailyGoalMinutes: 60,
      tutorLanguage: 'english' as TutorLanguage,
      themePreference: 'light' as ThemePreference,
      studyStreak: 1,
      totalStudyMinutes: 0,
      totalQuestionsAnswered: 0,
      lastActiveDate: today,
      starterSeeded: false,
      lastDevice: 'web',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initial);
    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateProfilePreferences(
  uid: string,
  updates: Partial<{
    displayName: string;
    examTrack: ExamTrack;
    targetExamDate: string;
    dailyGoalMinutes: number;
    tutorLanguage: TutorLanguage;
    themePreference: ThemePreference;
  }>
) {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      lastDevice: 'web',
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      payload.displayName = clampStr(updates.displayName || 'FEDPREP Student', FIELD_LIMITS.displayName);
    }
    if (updates.examTrack !== undefined) payload.examTrack = updates.examTrack;
    if (updates.targetExamDate !== undefined) payload.targetExamDate = updates.targetExamDate.slice(0, 32);
    if (updates.dailyGoalMinutes !== undefined) {
      payload.dailyGoalMinutes = Math.min(600, Math.max(10, Math.round(updates.dailyGoalMinutes)));
    }
    if (updates.tutorLanguage !== undefined) payload.tutorLanguage = updates.tutorLanguage;
    if (updates.themePreference !== undefined) payload.themePreference = updates.themePreference;

    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordStudyProgress(
  uid: string,
  profile: UserProfile,
  opts: { addMinutes?: number; addQuestions?: number }
) {
  const path = `users/${uid}`;
  try {
    const today = getTodayISO();
    const yesterday = getDateOffsetISO(-1);
    let nextStreak = profile.studyStreak || 1;
    if (profile.lastActiveDate !== today) {
      nextStreak = profile.lastActiveDate === yesterday ? nextStreak + 1 : 1;
    }

    const payload: Record<string, unknown> = {
      studyStreak: Math.min(3650, nextStreak),
      lastActiveDate: today,
      lastDevice: 'web',
      updatedAt: serverTimestamp(),
    };
    if (opts.addMinutes && opts.addMinutes > 0) {
      payload.totalStudyMinutes = increment(Math.round(opts.addMinutes));
    }
    if (opts.addQuestions && opts.addQuestions > 0) {
      payload.totalQuestionsAnswered = increment(Math.round(opts.addQuestions));
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function seedStarterPack(uid: string) {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    const deckId = safeId('deck');
    const deckRef = doc(db, 'users', uid, 'flashcardDecks', deckId);
    batch.set(deckRef, {
      ownerId: uid,
      title: STARTER_DECK.title,
      subject: STARTER_DECK.subject,
      description: STARTER_DECK.description,
      cardCount: STARTER_DECK.cards.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const nowTs = Timestamp.now();
    for (const c of STARTER_DECK.cards) {
      const cardRef = doc(db, 'users', uid, 'flashcardDecks', deckId, 'cards', safeId('card'));
      batch.set(cardRef, {
        ownerId: uid,
        deckId,
        front: clampStr(c.front, FIELD_LIMITS.front),
        back: clampStr(c.back, FIELD_LIMITS.back),
        hint: clampStr(c.hint, FIELD_LIMITS.hint),
        repetitions: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        nextReviewAt: nowTs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const n of STARTER_NOTES) {
      const noteRef = doc(db, 'users', uid, 'notes', safeId('note'));
      batch.set(noteRef, {
        ownerId: uid,
        title: clampStr(n.title, FIELD_LIMITS.title),
        subject: clampStr(n.subject, FIELD_LIMITS.subject),
        content: clampStr(n.content, FIELD_LIMITS.noteContent),
        tags: n.tags.slice(0, FIELD_LIMITS.maxTags),
        pinned: n.pinned,
        device: 'web',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const today = getTodayISO();
    const taskRef = doc(db, 'users', uid, 'studyTasks', safeId('task'));
    batch.set(taskRef, {
      ownerId: uid,
      title: 'Review Electrostatics formula sheet & complete 5 MCQs',
      subject: 'Physics',
      dueDate: today,
      durationMinutes: 35,
      priority: 'high',
      completed: false,
      device: 'web',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', uid), {
      starterSeeded: true,
      lastDevice: 'web',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Tutor Sessions & Messages
export async function createTutorSessionWithMessage(params: {
  uid: string;
  subject: string;
  userText: string;
  assistantText: string;
  hasAttachment: boolean;
}): Promise<string> {
  const sessionId = safeId('session');
  const path = `users/${params.uid}/tutorSessions/${sessionId}`;
  try {
    const batch = writeBatch(db);
    const sessionRef = doc(db, 'users', params.uid, 'tutorSessions', sessionId);
    batch.set(sessionRef, {
      ownerId: params.uid,
      title: clampStr(params.userText.replace(/\s+/g, ' '), 72) || 'Tutor Session',
      subject: clampStr(params.subject || 'General', FIELD_LIMITS.subject),
      mode: 'tutor',
      messageCount: 2,
      lastMessagePreview: clampStr(params.assistantText.replace(/\s+/g, ' '), 180),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const userMsgRef = doc(db, 'users', params.uid, 'tutorSessions', sessionId, 'messages', safeId('msg'));
    batch.set(userMsgRef, {
      ownerId: params.uid,
      sessionId,
      role: 'user',
      content: clampStr(params.userText, FIELD_LIMITS.messageContent),
      hasAttachment: params.hasAttachment,
      device: 'web',
      createdAt: serverTimestamp(),
    });

    const aiMsgRef = doc(db, 'users', params.uid, 'tutorSessions', sessionId, 'messages', safeId('msg'));
    batch.set(aiMsgRef, {
      ownerId: params.uid,
      sessionId,
      role: 'assistant',
      content: clampStr(params.assistantText, FIELD_LIMITS.messageContent),
      hasAttachment: false,
      device: 'web',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return sessionId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function appendTutorTurn(params: {
  uid: string;
  sessionId: string;
  userText: string;
  assistantText: string;
  hasAttachment: boolean;
}) {
  const path = `users/${params.uid}/tutorSessions/${params.sessionId}`;
  try {
    const batch = writeBatch(db);
    const sessionRef = doc(db, 'users', params.uid, 'tutorSessions', params.sessionId);
    batch.update(sessionRef, {
      messageCount: increment(2),
      lastMessagePreview: clampStr(params.assistantText.replace(/\s+/g, ' '), 180),
      updatedAt: serverTimestamp(),
    });
    const userMsgRef = doc(db, 'users', params.uid, 'tutorSessions', params.sessionId, 'messages', safeId('msg'));
    batch.set(userMsgRef, {
      ownerId: params.uid,
      sessionId: params.sessionId,
      role: 'user',
      content: clampStr(params.userText, FIELD_LIMITS.messageContent),
      hasAttachment: params.hasAttachment,
      device: 'web',
      createdAt: serverTimestamp(),
    });
    const aiMsgRef = doc(db, 'users', params.uid, 'tutorSessions', params.sessionId, 'messages', safeId('msg'));
    batch.set(aiMsgRef, {
      ownerId: params.uid,
      sessionId: params.sessionId,
      role: 'assistant',
      content: clampStr(params.assistantText, FIELD_LIMITS.messageContent),
      hasAttachment: false,
      device: 'web',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTutorSession(uid: string, sessionId: string) {
  const path = `users/${uid}/tutorSessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tutorSessions', sessionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Graded Submissions
export async function saveGradedSubmission(params: {
  uid: string;
  subject: string;
  questionPrompt: string;
  studentAnswer: string;
  maxMarks: number;
  awardedMarks: number;
  feedbackSummary: string;
  strengths: string[];
  improvements: string[];
  modelAnswer: string;
}) {
  const id = safeId('grade');
  const path = `users/${params.uid}/gradedSubmissions/${id}`;
  try {
    await setDoc(doc(db, 'users', params.uid, 'gradedSubmissions', id), {
      ownerId: params.uid,
      subject: clampStr(params.subject, FIELD_LIMITS.subject),
      questionPrompt: clampStr(params.questionPrompt, FIELD_LIMITS.questionPrompt),
      studentAnswer: clampStr(params.studentAnswer, FIELD_LIMITS.studentAnswer),
      maxMarks: params.maxMarks,
      awardedMarks: params.awardedMarks,
      feedbackSummary: clampStr(params.feedbackSummary, FIELD_LIMITS.feedbackSummary),
      strengths: params.strengths.slice(0, 10).map((s) => s.slice(0, 400)),
      improvements: params.improvements.slice(0, 10).map((s) => s.slice(0, 400)),
      modelAnswer: clampStr(params.modelAnswer, FIELD_LIMITS.modelAnswer),
      device: 'web',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// Quiz Attempts
export async function saveQuizAttempt(params: {
  uid: string;
  title: string;
  examTrack: ExamTrack;
  subject: string;
  topic: string;
  difficulty: DifficultyLevel;
  questions: QuizQuestion[];
  selectedAnswers: number[];
  durationSeconds: number;
  source: 'ai' | 'practice';
}) {
  const id = safeId('quiz');
  const path = `users/${params.uid}/quizAttempts/${id}`;
  const correctCount = params.questions.reduce(
    (acc, q, idx) => acc + (params.selectedAnswers[idx] === q.correctIndex ? 1 : 0),
    0
  );
  const accuracyPercent = Math.round((correctCount / params.questions.length) * 100);

  try {
    await setDoc(doc(db, 'users', params.uid, 'quizAttempts', id), {
      ownerId: params.uid,
      title: clampStr(params.title, FIELD_LIMITS.title),
      examTrack: params.examTrack,
      subject: clampStr(params.subject, FIELD_LIMITS.subject),
      topic: clampStr(params.topic || 'General', FIELD_LIMITS.topic),
      difficulty: params.difficulty,
      totalQuestions: params.questions.length,
      correctCount,
      accuracyPercent,
      durationSeconds: Math.min(14400, Math.max(0, Math.round(params.durationSeconds))),
      questions: params.questions.slice(0, 25),
      selectedAnswers: params.selectedAnswers.slice(0, 25),
      source: params.source,
      device: 'web',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, correctCount, accuracyPercent };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteQuizAttempt(uid: string, attemptId: string) {
  const path = `users/${uid}/quizAttempts/${attemptId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'quizAttempts', attemptId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Flashcards & SM-2 Spaced Repetition
export async function createFlashcardDeck(params: {
  uid: string;
  title: string;
  subject: string;
  description: string;
  initialCards?: Array<{ front: string; back: string; hint: string }>;
}) {
  const deckId = safeId('deck');
  const path = `users/${params.uid}/flashcardDecks/${deckId}`;
  try {
    const cards = (params.initialCards || []).slice(0, 20);
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', params.uid, 'flashcardDecks', deckId), {
      ownerId: params.uid,
      title: clampStr(params.title, FIELD_LIMITS.deckTitle),
      subject: clampStr(params.subject, FIELD_LIMITS.subject),
      description: clampStr(params.description, FIELD_LIMITS.description),
      cardCount: cards.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const nowTs = Timestamp.now();
    for (const c of cards) {
      batch.set(doc(db, 'users', params.uid, 'flashcardDecks', deckId, 'cards', safeId('card')), {
        ownerId: params.uid,
        deckId,
        front: clampStr(c.front, FIELD_LIMITS.front),
        back: clampStr(c.back, FIELD_LIMITS.back),
        hint: clampStr(c.hint || '', FIELD_LIMITS.hint),
        repetitions: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        nextReviewAt: nowTs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return deckId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function addCardToDeck(params: {
  uid: string;
  deckId: string;
  front: string;
  back: string;
  hint: string;
}) {
  const cardId = safeId('card');
  const path = `users/${params.uid}/flashcardDecks/${params.deckId}/cards/${cardId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', params.uid, 'flashcardDecks', params.deckId, 'cards', cardId), {
      ownerId: params.uid,
      deckId: params.deckId,
      front: clampStr(params.front, FIELD_LIMITS.front),
      back: clampStr(params.back, FIELD_LIMITS.back),
      hint: clampStr(params.hint || '', FIELD_LIMITS.hint),
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      nextReviewAt: Timestamp.now(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', params.uid, 'flashcardDecks', params.deckId), {
      cardCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function reviewFlashcardSM2(params: {
  uid: string;
  deckId: string;
  cardId: string;
  currentReps: number;
  currentInterval: number;
  currentEase: number;
  quality: 1 | 3 | 4 | 5; // Again=1, Hard=3, Good=4, Easy=5
}) {
  const path = `users/${params.uid}/flashcardDecks/${params.deckId}/cards/${params.cardId}`;
  let reps = params.currentReps;
  let interval = params.currentInterval;
  let ease = params.currentEase;

  if (params.quality < 3) {
    reps = 0;
    interval = 1;
  } else {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 4;
    else interval = Math.round(interval * ease);
    if (params.quality === 5) interval = Math.round(interval * 1.3);
    if (params.quality === 3) interval = Math.max(1, Math.round(interval * 0.8));
    reps += 1;
  }
  ease = ease + (0.1 - (5 - params.quality) * (0.08 + (5 - params.quality) * 0.02));
  ease = Math.min(4.0, Math.max(1.3, Math.round(ease * 100) / 100));
  interval = Math.min(3650, Math.max(1, interval));

  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + interval);

  try {
    await updateDoc(doc(db, 'users', params.uid, 'flashcardDecks', params.deckId, 'cards', params.cardId), {
      repetitions: reps,
      intervalDays: interval,
      easeFactor: ease,
      nextReviewAt: Timestamp.fromDate(nextDate),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFlashcardDeck(uid: string, deckId: string) {
  const path = `users/${uid}/flashcardDecks/${deckId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'flashcardDecks', deckId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Notes
export async function saveNote(params: {
  uid: string;
  id?: string;
  title: string;
  subject: string;
  content: string;
  tags: string[];
  pinned: boolean;
}) {
  const cleanTags = params.tags
    .map((t) => clampStr(t, FIELD_LIMITS.maxTagLen))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.maxTags);

  if (params.id) {
    const path = `users/${params.uid}/notes/${params.id}`;
    try {
      await updateDoc(doc(db, 'users', params.uid, 'notes', params.id), {
        title: clampStr(params.title, FIELD_LIMITS.title),
        subject: clampStr(params.subject, FIELD_LIMITS.subject),
        content: clampStr(params.content, FIELD_LIMITS.noteContent),
        tags: cleanTags,
        pinned: params.pinned,
        device: 'web',
        updatedAt: serverTimestamp(),
      });
      return params.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    const id = safeId('note');
    const path = `users/${params.uid}/notes/${id}`;
    try {
      await setDoc(doc(db, 'users', params.uid, 'notes', id), {
        ownerId: params.uid,
        title: clampStr(params.title, FIELD_LIMITS.title),
        subject: clampStr(params.subject, FIELD_LIMITS.subject),
        content: clampStr(params.content, FIELD_LIMITS.noteContent),
        tags: cleanTags,
        pinned: params.pinned,
        device: 'web',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
}

export async function toggleNotePin(uid: string, noteId: string, pinned: boolean) {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notes', noteId), {
      pinned,
      device: 'web',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteNote(uid: string, noteId: string) {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Study Tasks
export async function createStudyTask(params: {
  uid: string;
  title: string;
  subject: string;
  dueDate: string;
  durationMinutes: number;
  priority: PriorityLevel;
}) {
  const id = safeId('task');
  const path = `users/${params.uid}/studyTasks/${id}`;
  try {
    await setDoc(doc(db, 'users', params.uid, 'studyTasks', id), {
      ownerId: params.uid,
      title: clampStr(params.title, FIELD_LIMITS.taskTitle),
      subject: clampStr(params.subject, FIELD_LIMITS.subject),
      dueDate: params.dueDate.slice(0, 32),
      durationMinutes: Math.min(480, Math.max(5, Math.round(params.durationMinutes || 30))),
      priority: params.priority,
      completed: false,
      device: 'web',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleTaskComplete(uid: string, taskId: string, completed: boolean) {
  const path = `users/${uid}/studyTasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'studyTasks', taskId), {
      completed,
      device: 'web',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteStudyTask(uid: string, taskId: string) {
  const path = `users/${uid}/studyTasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'studyTasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createBatchStudyTasks(
  uid: string,
  tasks: Array<{ title: string; subject: string; dueDate: string; durationMinutes: number; priority: PriorityLevel }>
) {
  const path = `users/${uid}/studyTasks`;
  try {
    const batch = writeBatch(db);
    for (const t of tasks.slice(0, 10)) {
      batch.set(doc(db, 'users', uid, 'studyTasks', safeId('task')), {
        ownerId: uid,
        title: clampStr(t.title, FIELD_LIMITS.taskTitle),
        subject: clampStr(t.subject, FIELD_LIMITS.subject),
        dueDate: t.dueDate.slice(0, 32),
        durationMinutes: Math.min(480, Math.max(5, Math.round(t.durationMinutes || 30))),
        priority: t.priority,
        completed: false,
        device: 'web',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function collectionRef(uid: string, sub: string) {
  return collection(db, 'users', uid, sub);
}
