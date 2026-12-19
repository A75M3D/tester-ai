import { requireIdentity } from './_auth.js';

type Request = { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown };
type Response = { status: (code: number) => Response; json: (value: unknown) => void };
type QuestionType = 'single' | 'multiple' | 'true-false';
type ExamQuestion = { text: string; type: QuestionType; options: string[]; correct: number[]; explanation: string; source?: string };

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const MAX_SOURCE_CHARS = 900_000;
const MAX_QUESTIONS = 50;

function jsonResponse(res: Response, status: number, payload: unknown) { res.status(status).json(payload); }
function normalize(value: string) { return value.toLocaleLowerCase().replace(/\s+/g, ' ').trim(); }

function parseJson(text: string, requestedCount: number): ExamQuestion[] {
  const cleaned = text.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned) as { questions?: unknown };
  if (!Array.isArray(parsed.questions)) throw new Error('Gemini returned an invalid question set.');
  const seen = new Set<string>();
  const questions = parsed.questions.map((item): ExamQuestion => {
    const value = item as Record<string, unknown>;
    const type = value.type === 'multiple' || value.type === 'true-false' ? value.type : 'single';
    const options = Array.isArray(value.options) ? value.options.map(String).map(option => option.trim()).filter(Boolean) : [];
    const correct = Array.isArray(value.correct) ? value.correct.map(Number) : [Number(value.correct)];
    const expectedOptions = type === 'true-false' ? 2 : 4;
    const text = String(value.text || '').trim();
    const explanation = String(value.explanation || '').trim();
    const source = String(value.source || '').trim();
    const validCorrect = (type === 'multiple' ? correct.length >= 2 : correct.length === 1)
      && correct.every(index => Number.isInteger(index) && index >= 0 && index < expectedOptions)
      && new Set(correct).size === correct.length;
    if (!text || seen.has(normalize(text)) || options.length !== expectedOptions || !validCorrect || !explanation || (type === 'true-false' && (options[0] !== 'صحيح' || options[1] !== 'خطأ'))) {
      throw new Error('Gemini returned an invalid, duplicate, or unsupported question.');
    }
    seen.add(normalize(text));
    return { text, type, options, correct, explanation, ...(source ? { source } : {}) };
  });
  if (questions.length !== requestedCount) throw new Error(`Gemini returned ${questions.length} questions instead of ${requestedCount}.`);
  return questions;
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') return jsonResponse(res, 405, { error: 'Method not allowed.' });
  const testMode = process.env.TEST_MODE === 'true';
  if (!testMode) {
    try { await requireIdentity(req); } catch (error) {
      const message = error instanceof Error ? error.message : 'Authentication failed.';
      return jsonResponse(res, message === 'Authentication required.' ? 401 : 403, { error: message });
    }
  }
  if (!process.env.GEMINI_API_KEY) return jsonResponse(res, 503, { error: 'Gemini is not configured on the server.' });
  const body = (req.body || {}) as Record<string, unknown>;
  const sourceText = typeof body.sourceText === 'string' ? body.sourceText.trim() : '';
  const requestedQuestions = Number(body.questionCount ?? 10);
  const difficulty = body.difficulty === 'easy' || body.difficulty === 'hard' ? body.difficulty : 'medium';
  if (!sourceText) return jsonResponse(res, 400, { error: 'Document text is required.' });
  if (sourceText.length > MAX_SOURCE_CHARS) return jsonResponse(res, 413, { error: 'Document is too large to process safely.' });
  if (!Number.isInteger(requestedQuestions) || requestedQuestions < 1 || requestedQuestions > MAX_QUESTIONS) return jsonResponse(res, 400, { error: `questionCount must be between 1 and ${MAX_QUESTIONS}.` });

  const prompt = [
    'You generate educational exam questions strictly from the supplied document text.',
    'Do not use outside knowledge, invent facts, or ask ambiguous questions. Preserve the source language.',
    `Generate exactly ${requestedQuestions} distinct questions at ${difficulty} difficulty. Mix single, multiple, and true-false types when the count allows it. Single questions have exactly four options and one correct index. Multiple questions have exactly four options and two or more correct indices. True-false questions have exactly two options ["صحيح","خطأ"] and one correct index.`,
    'Every answer and explanation must be directly supported by the source. Include a page, slide, or section reference when present.',
    'Return JSON only: {"questions":[{"text":"...","type":"single|multiple|true-false","options":["..."],"correct":[0],"explanation":"...","source":"..."}]}',
    `DOCUMENT:\n${sourceText}`,
  ].join('\n\n');

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.25 } }),
    });
    const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; error?: { message?: string } };
    if (!response.ok) return jsonResponse(res, response.status >= 500 ? 502 : response.status, { error: data.error?.message || 'Gemini request failed.' });
    const text = data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('') || '';
    const questions = parseJson(text, requestedQuestions);
    return jsonResponse(res, 200, { exam: { questions, difficulty, sourceFileName: typeof body.sourceFileName === 'string' ? body.sourceFileName : undefined }, generatedBy: MODEL });
  } catch (error) { return jsonResponse(res, 502, { error: error instanceof Error ? error.message : 'Could not generate the exam.' }); }
}
