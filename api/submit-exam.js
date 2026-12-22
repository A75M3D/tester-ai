import { randomUUID } from 'node:crypto';
import { consumeRateLimit, FieldValue, getFirestore, json, methodNotAllowed, requireVerifiedUser } from './_security.js';

function sameAnswers(submitted, expected) {
  if (!Array.isArray(submitted) || !submitted.every(Number.isInteger)) return false;
  if (new Set(submitted).size !== submitted.length) return false;
  const left = [...submitted].sort((a, b) => a - b);
  const right = [...expected].sort((a, b) => a - b);
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export default async function handler(req, res) {
  if (methodNotAllowed(req, res)) return;
  let identity;
  try { identity = await requireVerifiedUser(req); }
  catch (error) { return json(res, error.statusCode || 401, { error: error.statusCode === 403 ? 'Email verification required.' : error.statusCode === 401 ? 'Authentication required.' : 'Request not allowed.' }); }

  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const examId = typeof body.examId === 'string' && /^[0-9a-f-]{36}$/i.test(body.examId) ? body.examId : '';
  const answers = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers : null;
  if (!examId || !answers || Object.keys(answers).length > 50) return json(res, 400, { error: 'Invalid submission.' });

  try {
    const quota = await consumeRateLimit(identity.uid, 'submit_exam', { limit: 30, windowMs: 60 * 60 * 1000 });
    if (!quota.allowed) return json(res, 429, { error: 'Hourly submission limit reached.' });
    const firestore = getFirestore();
    const examRef = firestore.doc(`users/${identity.uid}/exams/${examId}`);
    const keyRef = firestore.doc(`private_exam_answer_keys/${examId}`);
    const statisticsRef = firestore.doc(`user_statistics/${identity.uid}`);
    const attemptId = randomUUID();
    const durationSeconds = Number.isInteger(body.durationSeconds) ? Math.min(Math.max(body.durationSeconds, 0), 86_400) : 0;
    let result;

    await firestore.runTransaction(async (transaction) => {
      const [examSnapshot, keySnapshot, statisticsSnapshot] = await Promise.all([
        transaction.get(examRef), transaction.get(keyRef), transaction.get(statisticsRef),
      ]);
      const currentStatus = examSnapshot.get('status');
      if (!examSnapshot.exists || !keySnapshot.exists || keySnapshot.get('userId') !== identity.uid || !['ready', 'completed'].includes(currentStatus)) {
        const error = new Error('Submission is not available.');
        error.statusCode = 404;
        throw error;
      }
      const correctMap = keySnapshot.get('answers');
      const explanations = keySnapshot.get('explanations') || {};
      const questionIds = Object.keys(correctMap || {});
      if (questionIds.length === 0 || questionIds.length > 50 || Object.keys(answers).some((id) => !questionIds.includes(id))) {
        const error = new Error('Submission is not valid.');
        error.statusCode = 400;
        throw error;
      }
      const answerReview = {};
      let correctCount = 0;
      let answeredCount = 0;
      for (const questionId of questionIds) {
        const submitted = answers[questionId] === undefined ? [] : answers[questionId];
        if (!Array.isArray(submitted) || submitted.length > 4 || !submitted.every((value) => Number.isInteger(value) && value >= 0 && value < 4)) {
          const error = new Error('Submission is not valid.');
          error.statusCode = 400;
          throw error;
        }
        if (submitted.length) answeredCount += 1;
        const matches = sameAnswers(submitted, correctMap[questionId]);
        if (matches) correctCount += 1;
        answerReview[questionId] = { selected: submitted, correct: correctMap[questionId], isCorrect: matches, explanation: typeof explanations[questionId] === 'string' ? explanations[questionId] : '' };
      }
      const total = questionIds.length;
      const percentage = Math.round((correctCount / total) * 100);
      const previous = statisticsSnapshot.data() || {};
      const completedBefore = Math.max(0, Number(previous.totalExamsCompleted) || 0);
      const previousAverage = Number(previous.averageScore) || 0;
      const nextAverage = Math.round(((previousAverage * completedBefore) + percentage) / (completedBefore + 1));
      const attemptRef = firestore.doc(`users/${identity.uid}/attempts/${attemptId}`);
      transaction.set(attemptRef, {
        attemptId,
        examId,
        userId: identity.uid,
        answers: answerReview,
        totalQuestions: total,
        answeredQuestions: answeredCount,
        correctAnswers: correctCount,
        incorrectAnswers: answeredCount - correctCount,
        unansweredQuestions: total - answeredCount,
        score: correctCount,
        percentage,
        durationSeconds,
        status: 'submitted',
        startedAt: FieldValue.serverTimestamp(),
        submittedAt: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      });
      transaction.update(examRef, { status: 'completed', completedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      transaction.set(statisticsRef, {
        userId: identity.uid,
        totalExamsCompleted: FieldValue.increment(1),
        totalQuestionsAnswered: FieldValue.increment(answeredCount),
        totalCorrectAnswers: FieldValue.increment(correctCount),
        totalIncorrectAnswers: FieldValue.increment(answeredCount - correctCount),
        averageScore: nextAverage,
        highestScore: Math.max(Number(previous.highestScore) || 0, percentage),
        totalStudyTimeSeconds: FieldValue.increment(durationSeconds),
        lastActivityAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      result = { attemptId, totalQuestions: total, answeredQuestions: answeredCount, correctAnswers: correctCount, incorrectAnswers: answeredCount - correctCount, percentage, durationSeconds, review: answerReview };
    });
    return json(res, 200, result);
  } catch (error) {
    const status = Number.isInteger(error?.statusCode) ? error.statusCode : 503;
    return json(res, status, { error: status === 400 ? 'Submission is not valid.' : status === 404 ? 'Exam was not found or has already been submitted.' : status === 429 ? 'Too many requests.' : 'Could not submit the exam.' });
  }
}
