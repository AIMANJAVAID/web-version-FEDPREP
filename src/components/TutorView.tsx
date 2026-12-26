import React, { useEffect, useRef, useState } from 'react';
import {
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  CheckCircle2,
  ClipboardCheck,
  ImagePlus,
  MessageSquarePlus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  getTrackInfo,
  type GradedSubmission,
  type TutorLanguage,
  type TutorMessage,
  type TutorSession,
  type UserProfile,
} from '../types/fedprep';
import { askTutor, gradeAnswer } from '../lib/api';
import { handleFirestoreError, OperationType } from '../lib/firebase';
import {
  appendTutorTurn,
  collectionRef,
  createTutorSessionWithMessage,
  deleteTutorSession,
  recordStudyProgress,
  saveGradedSubmission,
  updateProfilePreferences,
} from '../lib/firestoreSync';

interface TutorViewProps {
  uid: string;
  profile: UserProfile;
  sessions: TutorSession[];
  submissions: GradedSubmission[];
}

export const TutorView: React.FC<TutorViewProps> = ({
  uid,
  profile,
  sessions,
  submissions,
}) => {
  const [mode, setMode] = useState<'chat' | 'grader'>('chat');
  const trackInfo = getTrackInfo(profile.examTrack);
  const [subject, setSubject] = useState(trackInfo.subjects[0] || 'Physics');

  // Chat state
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [imageData, setImageData] = useState<{ base64: string; mimeType: string; previewUrl: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Grader state
  const [questionPrompt, setQuestionPrompt] = useState('');
  const [studentAnswer, setStudentAnswer] = useState('');
  const [maxMarks, setMaxMarks] = useState(10);
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [latestGrade, setLatestGrade] = useState<GradedSubmission | null>(null);

  // Keep subject valid when track changes
  useEffect(() => {
    if (!trackInfo.subjects.includes(subject)) {
      setSubject(trackInfo.subjects[0] || 'General');
    }
  }, [trackInfo.subjects, subject]);

  // Real-time messages listener for the active session
  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }
    const path = `users/${uid}/tutorSessions/${activeSessionId}/messages`;
    const q = query(
      collectionRef(uid, `tutorSessions/${activeSessionId}/messages`),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TutorMessage, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [uid, activeSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setChatError('Please attach an image smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      if (commaIdx !== -1) {
        setImageData({
          base64: result.slice(commaIdx + 1),
          mimeType: file.type || 'image/jpeg',
          previewUrl: result,
        });
        setChatError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = prompt.trim();
    if (!text || sending) return;

    setSending(true);
    setChatError(null);
    const attachment = imageData;
    setPrompt('');
    setImageData(null);

    try {
      const historyPayload = messages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const { reply } = await askTutor({
        history: historyPayload,
        message: text,
        subject,
        examTrack: profile.examTrack,
        language: profile.tutorLanguage,
        imageBase64: attachment?.base64,
        imageMimeType: attachment?.mimeType,
      });

      if (!activeSessionId) {
        const newId = await createTutorSessionWithMessage({
          uid,
          subject,
          userText: text,
          assistantText: reply,
          hasAttachment: Boolean(attachment),
        });
        setActiveSessionId(newId);
      } else {
        await appendTutorTurn({
          uid,
          sessionId: activeSessionId,
          userText: text,
          assistantText: reply,
          hasAttachment: Boolean(attachment),
        });
      }

      await recordStudyProgress(uid, profile, { addQuestions: 1, addMinutes: 2 });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach AI Tutor.');
      setPrompt(text);
    } finally {
      setSending(false);
    }
  };

  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionPrompt.trim() || !studentAnswer.trim() || grading) return;
    setGrading(true);
    setGradeError(null);
    try {
      const result = await gradeAnswer({
        subject,
        examTrack: profile.examTrack,
        questionPrompt: questionPrompt.trim(),
        studentAnswer: studentAnswer.trim(),
        maxMarks,
        language: profile.tutorLanguage,
      });

      const id = await saveGradedSubmission({
        uid,
        subject,
        questionPrompt: questionPrompt.trim(),
        studentAnswer: studentAnswer.trim(),
        ...result,
      });

      setLatestGrade({
        id,
        ownerId: uid,
        subject,
        questionPrompt: questionPrompt.trim(),
        studentAnswer: studentAnswer.trim(),
        ...result,
        device: 'web',
        createdAt: null,
        updatedAt: null,
      });
      await recordStudyProgress(uid, profile, { addQuestions: 1, addMinutes: 5 });
    } catch (err) {
      setGradeError(err instanceof Error ? err.message : 'Grading failed.');
    } finally {
      setGrading(false);
    }
  };

  const displayedGrade = latestGrade || submissions[0] || null;

  return (
    <div className="space-y-6">
      {/* Header + Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Tutor &amp; Answer Grader
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            All chats and graded answers sync live with your Android app.
          </p>
        </div>

        <div className="flex items-center gap-2 w-fit">
          <button
            type="button"
            onClick={() => setMode('chat')}
            className={`px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 btn-3d ${
              mode === 'chat' ? 'btn-3d-primary' : 'btn-3d-secondary'
            }`}
          >
            Tutor Chat
          </button>
          <button
            type="button"
            onClick={() => setMode('grader')}
            className={`px-4 py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 btn-3d ${
              mode === 'grader' ? 'btn-3d-primary' : 'btn-3d-secondary'
            }`}
          >
            Grade Answer
          </button>
        </div>
      </div>

      {/* Shared controls bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="h-9 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-white dark:bg-[#131D33] px-3 text-xs font-semibold text-slate-800 dark:text-slate-200"
        >
          {trackInfo.subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Tutor response language"
          value={profile.tutorLanguage}
          onChange={(e) =>
            updateProfilePreferences(uid, { tutorLanguage: e.target.value as TutorLanguage })
          }
          className="h-9 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-white dark:bg-[#131D33] px-3 text-xs font-semibold text-slate-800 dark:text-slate-200"
        >
          <option value="english">Language: English</option>
          <option value="roman_urdu">Language: Roman Urdu</option>
          <option value="urdu">Language: Urdu</option>
        </select>
      </div>

      {mode === 'chat' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Sessions List */}
          <aside className="lg:col-span-4 xl:col-span-3 rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d flex flex-col max-h-[600px]">
            <div className="p-4 border-b border-blue-50 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Recent Chats
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveSessionId(null);
                  setMessages([]);
                  setChatError(null);
                }}
                className="btn-3d btn-3d-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                New
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-blue-50 dark:divide-slate-800">
              {sessions.length === 0 ? (
                <p className="p-4 text-xs text-slate-500 dark:text-slate-400">
                  No saved chats yet. Ask your first question to start syncing.
                </p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className={`flex items-start justify-between gap-2 p-3.5 cursor-pointer transition-colors ${
                      activeSessionId === s.id
                        ? 'bg-blue-50/90 dark:bg-blue-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                    onClick={() => setActiveSessionId(s.id)}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {s.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {s.subject} &middot; {s.messageCount} msgs
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Delete chat session"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (activeSessionId === s.id) setActiveSessionId(null);
                        deleteTutorSession(uid, s.id);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>

          {/* Active Chat Column */}
          <div className="lg:col-span-8 xl:col-span-9 rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d flex flex-col h-[600px]">
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {messages.length === 0 && !sending ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4">
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Ask any {subject} question
                  </h2>
                  <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                    Type a concept, past-paper question, or attach a textbook photo for step-by-step explanation.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2.5 max-w-lg">
                    {[
                      `Explain the highest-yield ${subject} topic for exams`,
                      'Solve a step-by-step numerical example with formulas',
                      'Give me 3 likely short questions with ideal answers',
                    ].map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => setPrompt(suggestion)}
                        className="btn-3d btn-3d-secondary rounded-xl px-3.5 py-2 text-xs font-medium"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-blue-600 text-white shadow-[0_3px_0_#1D4ED8]'
                          : 'bg-blue-50/70 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 border border-blue-100 dark:border-slate-700'
                      }`}
                    >
                      {m.hasAttachment && (
                        <p className="mb-1.5 text-xs opacity-80">Attached question photo</p>
                      )}
                      {m.content}
                      <p
                        className={`mt-1.5 text-[11px] ${
                          m.role === 'user' ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {m.role === 'user' ? `You · ${m.device}` : 'FEDPREP AI'}
                      </p>
                    </div>
                  </div>
                ))
              )}

              {sending && (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-blue-50 dark:bg-slate-800/80 px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                    Preparing step-by-step explanation...
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {chatError && (
              <div className="px-5 py-2 text-xs text-rose-600 dark:text-rose-400 border-t border-blue-50 dark:border-slate-800">
                {chatError}
              </div>
            )}

            {imageData && (
              <div className="px-5 pt-3 flex items-center gap-3 border-t border-blue-50 dark:border-slate-800">
                <img
                  src={imageData.previewUrl}
                  alt="Attached textbook question"
                  className="h-14 w-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                />
                <span className="text-xs text-slate-600 dark:text-slate-400">Photo attached</span>
                <button
                  type="button"
                  onClick={() => setImageData(null)}
                  className="ml-auto p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  aria-label="Remove attached photo"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="p-4 border-t border-blue-50 dark:border-slate-800 flex items-end gap-2.5"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImagePick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach textbook photo"
                className="btn-3d btn-3d-secondary flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              >
                <ImagePlus className="h-4 w-4 text-blue-600 dark:text-sky-400" />
              </button>
              <textarea
                rows={1}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={`Ask your ${subject} question...`}
                className="flex-1 min-h-[44px] max-h-32 resize-none rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              <button
                type="submit"
                disabled={sending || !prompt.trim()}
                aria-label="Send message"
                className="btn-3d btn-3d-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      ) : (
        /* Subjective Answer Grader */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleGradeSubmit}
            className="lg:col-span-6 rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-blue-600 dark:text-sky-400" />
              Submit answer for rubric grading
            </h2>

            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label htmlFor="grader-question" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Exam Question
                </label>
                <textarea
                  id="grader-question"
                  rows={3}
                  value={questionPrompt}
                  onChange={(e) => setQuestionPrompt(e.target.value)}
                  placeholder="Paste the short/long question or CSS essay prompt..."
                  className="w-full rounded-xl border border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            </div>

            <div>
              <label htmlFor="grader-answer" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Your Written Answer
              </label>
              <textarea
                id="grader-answer"
                rows={7}
                value={studentAnswer}
                onChange={(e) => setStudentAnswer(e.target.value)}
                placeholder="Write or paste your answer here..."
                className="w-full rounded-xl border border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <label htmlFor="grader-marks" className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Max Marks
                </label>
                <input
                  id="grader-marks"
                  type="number"
                  min={1}
                  max={100}
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(Math.min(100, Math.max(1, Number(e.target.value) || 10)))}
                  className="h-9 w-20 rounded-lg border border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-2.5 text-sm font-mono text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <button
                type="submit"
                disabled={grading || !questionPrompt.trim() || !studentAnswer.trim()}
                className="btn-3d btn-3d-primary inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
              >
                {grading ? 'Grading...' : 'Grade Answer'}
              </button>
            </div>

            {gradeError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{gradeError}</p>
            )}
          </form>

          {/* Evaluation Output */}
          <div className="lg:col-span-6 space-y-5">
            {displayedGrade ? (
              <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {displayedGrade.subject} &middot; Graded submission
                    </p>
                    <h3 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
                      Examiner Evaluation
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-3xl font-bold text-blue-600 dark:text-sky-400 tabular-nums">
                      {displayedGrade.awardedMarks}
                      <span className="text-base text-slate-400 font-normal">/{displayedGrade.maxMarks}</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {Math.round((displayedGrade.awardedMarks / displayedGrade.maxMarks) * 100)}%
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {displayedGrade.feedbackSummary}
                </p>

                {displayedGrade.strengths.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-teal-600 dark:text-teal-400 mb-2">
                      Strengths
                    </h4>
                    <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {displayedGrade.strengths.map((s, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {displayedGrade.improvements.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-amber-600 dark:text-amber-400 mb-2">
                      To reach full marks
                    </h4>
                    <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {displayedGrade.improvements.map((imp, idx) => (
                        <li key={idx}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-4 border-t border-blue-50 dark:border-slate-800">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                    Model Exam Answer
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap">
                    {displayedGrade.modelAnswer}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-blue-200 dark:border-slate-700 p-10 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No graded submissions yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Paste any subjective question and answer on the left to receive examiner marks, feedback, and a model answer synced to Android.
                </p>
              </div>
            )}

            {submissions.length > 1 && (
              <div className="rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-5">
                <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">
                  Past Graded Submissions
                </h4>
                <ul className="divide-y divide-blue-50 dark:divide-slate-800">
                  {submissions.slice(0, 5).map((sub) => (
                    <li key={sub.id}>
                      <button
                        type="button"
                        onClick={() => setLatestGrade(sub)}
                        className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:opacity-80"
                      >
                        <span className="text-sm text-slate-800 dark:text-slate-200 truncate">
                          {sub.questionPrompt}
                        </span>
                        <span className="font-mono text-xs font-bold text-blue-600 dark:text-sky-400 tabular-nums shrink-0">
                          {sub.awardedMarks}/{sub.maxMarks}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
