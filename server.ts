import 'dotenv/config';
import express, { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function handleApiError(res: Response, error: unknown, context: string) {
  console.error(`[FEDPREP API] ${context}:`, error);
  const message = error instanceof Error ? error.message : 'Unexpected server error.';
  if (message.includes('GEMINI_API_KEY is not configured')) {
    return res.status(503).json({
      error: 'AI service key is not configured yet. Please check Settings > Secrets.',
    });
  }
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
    return res.status(403).json({
      error: 'The AI service rejected the API key. Please verify it in Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return res.status(429).json({
      error: 'AI rate limit reached. Please wait a moment and try again.',
    });
  }
  return res.status(500).json({ error: message });
}

function trackLabel(examTrack: string): string {
  switch (examTrack) {
    case 'FBISE_MATRIC':
      return 'FBISE Federal Board Matric (Class 9 & 10)';
    case 'FBISE_HSSC':
      return 'FBISE Federal Board HSSC (Class 11 & 12)';
    case 'CSS_PMS':
      return 'CSS / PMS Competitive Exams';
    case 'FPSC_NTS':
      return 'FPSC / NTS / PPSC General Recruitment Exams';
    case 'MDCAT_ECAT':
      return 'MDCAT / ECAT University Entry Tests';
    default:
      return 'Federal Board & Competitive Exams';
  }
}

function languageInstruction(lang: string): string {
  if (lang === 'roman_urdu') {
    return 'Respond in clear, friendly Roman Urdu (Urdu written in English letters) mixed naturally with standard English scientific/academic terms.';
  }
  if (lang === 'urdu') {
    return 'Respond primarily in clear, formal Urdu script while keeping formulas and standard scientific symbols in English.';
  }
  return 'Respond in clear, crisp, student-friendly English.';
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'fedprep-ai' });
  });

  // 1. Multi-turn AI Tutor Chat (supports optional image attachment as base64)
  app.post('/api/gemini/tutor', async (req: Request, res: Response) => {
    try {
      const {
        history = [],
        message,
        subject = 'General',
        examTrack = 'FBISE_HSSC',
        language = 'english',
        imageBase64,
        imageMimeType,
      } = req.body ?? {};

      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'Please enter a question for the tutor.' });
      }

      const ai = getAiClient();
      const systemInstruction = [
        `You are FEDPREP AI, a rigorous and encouraging exam preparation tutor specializing in ${trackLabel(String(examTrack))}.`,
        `Current subject focus: ${String(subject).slice(0, 80)}.`,
        languageInstruction(String(language)),
        'Structure answers cleanly with short sections, numbered steps for numericals or derivations, key exam tips, and clear definitions.',
        'Do not use markdown code fences unless the subject is Computer Science or Programming.',
        'Keep responses focused, accurate, and high-yield for board and competitive exams (around 150-350 words unless a full derivation or essay outline is requested).',
      ].join(' ');

      const safeHistory = Array.isArray(history)
        ? history.slice(-10).filter(
            (m): m is { role: 'user' | 'assistant'; content: string } =>
              m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0
          )
        : [];

      const userBlocks: Array<Record<string, unknown>> = [];
      if (
        imageBase64 &&
        typeof imageBase64 === 'string' &&
        imageMimeType &&
        typeof imageMimeType === 'string' &&
        imageMimeType.startsWith('image/')
      ) {
        userBlocks.push({
          type: 'image',
          mime_type: imageMimeType,
          data: imageBase64,
        });
      }
      userBlocks.push({
        type: 'text',
        text: message.trim().slice(0, 4000),
      });

      const inputPayload: Array<Record<string, unknown>> = [
        ...safeHistory.map((m) =>
          m.role === 'user'
            ? {
                type: 'user_input',
                content: [{ type: 'text', text: m.content.slice(0, 3000) }],
              }
            : {
                type: 'model_output',
                content: [{ type: 'text', text: m.content.slice(0, 4000) }],
              }
        ),
        {
          type: 'user_input',
          content: userBlocks,
        },
      ];

      const interaction = await ai.interactions.create({
        model: MODEL,
        input: inputPayload as never,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        return res.status(502).json({ error: 'The tutor returned an empty response. Please try again.' });
      }
      return res.json({ reply });
    } catch (error) {
      return handleApiError(res, error, 'tutor');
    }
  });

  // 2. Subjective Answer Grading with Rubric
  app.post('/api/gemini/grade', async (req: Request, res: Response) => {
    try {
      const {
        subject = 'General',
        examTrack = 'FBISE_HSSC',
        questionPrompt,
        studentAnswer,
        maxMarks = 10,
        language = 'english',
      } = req.body ?? {};

      if (!questionPrompt || typeof questionPrompt !== 'string' || !questionPrompt.trim()) {
        return res.status(400).json({ error: 'Question prompt is required.' });
      }
      if (!studentAnswer || typeof studentAnswer !== 'string' || !studentAnswer.trim()) {
        return res.status(400).json({ error: 'Student answer is required.' });
      }

      const safeMaxMarks = Math.min(100, Math.max(1, Math.round(Number(maxMarks) || 10)));
      const ai = getAiClient();

      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `You are a strict yet constructive Federal Board & CSS examiner grading a student response for ${trackLabel(String(examTrack))} in ${String(subject).slice(0, 80)}. ${languageInstruction(String(language))} Grade fairly out of ${safeMaxMarks} marks based on conceptual accuracy, structure, terminology, and completeness.`,
        input: `Question (${safeMaxMarks} marks):\n${questionPrompt.trim().slice(0, 2000)}\n\nStudent Answer:\n${studentAnswer.trim().slice(0, 8000)}`,
        store: false,
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              awardedMarks: { type: 'number', description: `Score between 0 and ${safeMaxMarks}.` },
              feedbackSummary: { type: 'string', description: 'Concise overall examiner evaluation.' },
              strengths: {
                type: 'array',
                items: { type: 'string' },
                description: '2 to 4 specific strengths in the student answer.',
              },
              improvements: {
                type: 'array',
                items: { type: 'string' },
                description: '2 to 4 concrete missing points or improvements to earn full marks.',
              },
              modelAnswer: { type: 'string', description: 'A crisp, exam-ready full-marks model answer.' },
            },
            required: ['awardedMarks', 'feedbackSummary', 'strengths', 'improvements', 'modelAnswer'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      const clampedMarks = Math.min(safeMaxMarks, Math.max(0, Number(parsed.awardedMarks) || 0));

      return res.json({
        maxMarks: safeMaxMarks,
        awardedMarks: Math.round(clampedMarks * 10) / 10,
        feedbackSummary: String(parsed.feedbackSummary || 'Evaluation completed.').slice(0, 3000),
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 10).map((s: unknown) => String(s).slice(0, 400)) : [],
        improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 10).map((s: unknown) => String(s).slice(0, 400)) : [],
        modelAnswer: String(parsed.modelAnswer || '').slice(0, 6000),
      });
    } catch (error) {
      return handleApiError(res, error, 'grade');
    }
  });

  // 3. Structured Mock Quiz Generator
  app.post('/api/gemini/generate-quiz', async (req: Request, res: Response) => {
    try {
      const {
        examTrack = 'FBISE_HSSC',
        subject = 'Physics',
        topic = 'Full Syllabus Mix',
        difficulty = 'medium',
        count = 5,
      } = req.body ?? {};

      const safeCount = Math.min(15, Math.max(3, Math.round(Number(count) || 5)));
      const safeDiff = ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium';

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `You are an expert paper-setter for ${trackLabel(String(examTrack))}. Generate exactly ${safeCount} authentic, accurate, non-ambiguous multiple-choice questions for Subject: "${String(subject).slice(0, 80)}", Topic: "${String(topic).slice(0, 120)}", Difficulty: "${safeDiff}". Each question must have exactly 4 plausible options, one correct zero-based index (0 to 3), and a clear short explanation.`,
        input: `Generate ${safeCount} MCQs now.`,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['title', 'questions'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      const questions = Array.isArray(parsed.questions)
        ? parsed.questions.slice(0, safeCount).map((q: Record<string, unknown>) => {
            const opts = Array.isArray(q.options)
              ? q.options.slice(0, 4).map((o) => String(o).slice(0, 260))
              : ['A', 'B', 'C', 'D'];
            while (opts.length < 4) opts.push('None of the above');
            const idx = Math.min(3, Math.max(0, Number(q.correctIndex) || 0));
            return {
              question: String(q.question || '').slice(0, 600),
              options: opts,
              correctIndex: idx,
              explanation: String(q.explanation || '').slice(0, 600),
            };
          })
        : [];

      if (questions.length === 0) {
        return res.status(502).json({ error: 'Could not generate quiz questions. Please retry.' });
      }

      return res.json({
        title: String(parsed.title || `${subject}: ${topic}`).slice(0, 160),
        questions,
      });
    } catch (error) {
      return handleApiError(res, error, 'generate-quiz');
    }
  });

  // 4. AI Flashcards Generator
  app.post('/api/gemini/generate-flashcards', async (req: Request, res: Response) => {
    try {
      const { examTrack = 'FBISE_HSSC', subject = 'Chemistry', topic = 'Key Concepts', count = 6 } = req.body ?? {};
      const safeCount = Math.min(12, Math.max(3, Math.round(Number(count) || 6)));

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `You create high-retention active-recall flashcards for ${trackLabel(String(examTrack))}. Generate exactly ${safeCount} concise flashcards on Subject: "${String(subject).slice(0, 80)}", Topic: "${String(topic).slice(0, 120)}". Front is a sharp question, formula prompt, or term. Back is a clear concise answer. Hint is a brief memory cue.`,
        input: `Create ${safeCount} study flashcards now.`,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              cards: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    front: { type: 'string' },
                    back: { type: 'string' },
                    hint: { type: 'string' },
                  },
                  required: ['front', 'back', 'hint'],
                },
              },
            },
            required: ['cards'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      const cards = Array.isArray(parsed.cards)
        ? parsed.cards.slice(0, safeCount).map((c: Record<string, unknown>) => ({
            front: String(c.front || '').slice(0, 800),
            back: String(c.back || '').slice(0, 2000),
            hint: String(c.hint || '').slice(0, 400),
          }))
        : [];

      return res.json({ cards });
    } catch (error) {
      return handleApiError(res, error, 'generate-flashcards');
    }
  });

  // 5. AI Note Summarizer & Cleanup
  app.post('/api/gemini/summarize-note', async (req: Request, res: Response) => {
    try {
      const { title = '', content = '', subject = 'General', language = 'english' } = req.body ?? {};
      if (!content || typeof content !== 'string' || !content.trim()) {
        return res.status(400).json({ error: 'Note content is required.' });
      }

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `You organize rough student study notes into crisp, exam-ready revision sheets. Subject: ${String(subject).slice(0, 80)}. ${languageInstruction(String(language))} Return clean bulleted sections: Core Summary, Key Formulas/Facts, and Likely Exam Questions. No markdown fences.`,
        input: `Title: ${String(title).slice(0, 160)}\n\nContent:\n${content.slice(0, 10000)}`,
        store: false,
        generation_config: { thinking_level: 'low' },
      });

      return res.json({
        summary: (interaction.output_text || '').trim().slice(0, 12000),
      });
    } catch (error) {
      return handleApiError(res, error, 'summarize-note');
    }
  });

  // 6. AI Study Plan Generator
  app.post('/api/gemini/generate-plan', async (req: Request, res: Response) => {
    try {
      const {
        examTrack = 'FBISE_HSSC',
        subjects = ['Physics', 'Chemistry', 'Mathematics'],
        dailyMinutes = 90,
        days = 5,
      } = req.body ?? {};

      const safeDays = Math.min(7, Math.max(3, Math.round(Number(days) || 5)));
      const safeSubjects = Array.isArray(subjects) && subjects.length > 0
        ? subjects.slice(0, 8).map((s) => String(s).slice(0, 60))
        : ['Physics', 'Chemistry', 'Mathematics'];
      const safeMinutes = Math.min(360, Math.max(30, Math.round(Number(dailyMinutes) || 90)));

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `Create a realistic, high-impact ${safeDays}-day exam study schedule for ${trackLabel(String(examTrack))}. Available daily time: ~${safeMinutes} minutes. Return 6 to 8 specific, actionable study tasks distributed across Day 0 (today) through Day ${safeDays - 1}.`,
        input: `Subjects to cover: ${safeSubjects.join(', ')}. Generate focused tasks with dayOffset (0 to ${safeDays - 1}), durationMinutes (20 to 90), priority (low/medium/high), subject, and clear title.`,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              tasks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    subject: { type: 'string' },
                    dayOffset: { type: 'integer' },
                    durationMinutes: { type: 'integer' },
                    priority: { type: 'string', enum: ['low', 'medium', 'high'] },
                  },
                  required: ['title', 'subject', 'dayOffset', 'durationMinutes', 'priority'],
                },
              },
            },
            required: ['tasks'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      const tasks = Array.isArray(parsed.tasks)
        ? parsed.tasks.slice(0, 8).map((t: Record<string, unknown>) => ({
            title: String(t.title || 'Focused revision session').slice(0, 180),
            subject: String(t.subject || safeSubjects[0]).slice(0, 80),
            dayOffset: Math.min(safeDays - 1, Math.max(0, Number(t.dayOffset) || 0)),
            durationMinutes: Math.min(180, Math.max(15, Number(t.durationMinutes) || 45)),
            priority: ['low', 'medium', 'high'].includes(String(t.priority)) ? String(t.priority) : 'medium',
          }))
        : [];

      return res.json({ tasks });
    } catch (error) {
      return handleApiError(res, error, 'generate-plan');
    }
  });

  // 7. Quick AI Study Brief
  app.post('/api/gemini/study-brief', async (req: Request, res: Response) => {
    try {
      const { examTrack = 'FBISE_HSSC', weakSubject = 'Physics', streak = 0, dueCards = 0, language = 'english' } = req.body ?? {};
      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: `You are FEDPREP AI study coach. Give one crisp, high-yield 2-sentence daily study tip plus one short exam fact or formula for ${trackLabel(String(examTrack))}. ${languageInstruction(String(language))}`,
        input: `Focus subject: ${String(weakSubject).slice(0, 80)}. Current streak: ${Number(streak) || 0} days. Due flashcards: ${Number(dueCards) || 0}.`,
        store: false,
        generation_config: { thinking_level: 'low' },
      });

      return res.json({ brief: (interaction.output_text || '').trim().slice(0, 1000) });
    } catch (error) {
      return handleApiError(res, error, 'study-brief');
    }
  });

  // Mount Vite middleware in dev, or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FEDPREP AI server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start FEDPREP AI server:', err);
  process.exit(1);
});
