import { useEffect, useMemo, useRef, useState } from 'react';
import { authErrorMessage, isAdminUser, login, loginWithGoogle, logout, refreshVerifiedLogin, register, resendVerificationEmail, resetPassword } from './services/auth.service';
import { subscribeToAuth } from './services/auth.service';
import { getUserStatistics } from './services/users.service';
import { auth } from './lib/firebase';
import { extractDocumentText } from './services/documentText';
import { generateExam, getExamQuestions, listExamAttempts, listUserExams, submitExam } from './services/exams.service';

const copy = {
  ar: {
    brand: 'Tester Ai', tagline: 'أنشئ اختبارًا تلقائيًا من ملفاتك، واختبر نفسك وصحّح أخطاءك', welcome: 'اختبر معرفتك بثقة', welcomeSub: 'تعلّم بوضوح، وتقدّم بثبات', login: 'تسجيل الدخول', email: 'البريد الإلكتروني', password: 'كلمة المرور', enter: 'دخول', or: 'أو', google: 'باستخدام Google', create: 'إنشاء حساب جديد', forgot: 'نسيت كلمة المرور؟', home: 'الرئيسية', exams: 'اختباراتي', profile: 'الملف الشخصي', dashboard: 'مرحبًا بك في Tester AI', createExam: 'أنشئ اختباراتك من ملفاتك بسهولة', start: 'ابدأ الآن', stats: 'إحصائياتك', examsCount: 'اختباراتي', success: 'معدل النجاح', completed: 'الاختبارات المكتملة', studyTime: 'وقت التعلم', quick: 'أدوات سريعة', settings: 'الإعدادات', api: 'مدير API', help: 'المساعدة', providerTitle: 'اختر مصدر الاختبار', providerSub: 'اختر المصدر المناسب لإنشاء اختبارك', gemini: 'Gemini API', default: 'الافتراضي', fastest: 'الأفضل والأسرع', openrouter: 'خيارات OpenRouter', save: 'حفظ الاختيار', upload: 'رفع ملفك', uploadSub: 'اختر ملفًا من جهازك للرفع', follow: 'متابعة', config: 'إعدادات الاختبار', configSub: 'خصص اختبارك حسب احتياجاتك', questions: 'عدد الأسئلة', difficulty: 'مستوى الصعوبة', easy: 'سهل', medium: 'متوسط', hard: 'صعب', types: 'أنواع الأسئلة', tf: 'صح أم خطأ', multi: 'اختيار من متعدد', direct: 'اختيار متعدد', advanced: 'خيارات متقدمة', generate: 'إنشاء الاختبار', running: 'الاختبار قيد التنفيذ', question: 'السؤال', next: 'التالي', previous: 'السابق', result: 'ممتاز!', resultSub: 'لقد أكملت الاختبار بنجاح', final: 'النتيجة النهائية', correct: 'الإجابات الصحيحة', wrong: 'الإجابات الخاطئة', time: 'الوقت المستغرق', download: 'تحميل النتيجة PDF', review: 'مراجعة الإجابات', backHome: 'العودة إلى الرئيسية', language: 'اللغة', auto: 'تلقائي', english: 'English', arabic: 'العربية'
  },
  en: {
    brand: 'Tester Ai', tagline: 'Create a test from your files, test yourself, and correct your mistakes', welcome: 'Test your knowledge with confidence', welcomeSub: 'Learn clearly, progress steadily', login: 'Sign in', email: 'Email address', password: 'Password', enter: 'Sign in', or: 'or', google: 'Continue with Google', create: 'Create a new account', forgot: 'Forgot password?', home: 'Home', exams: 'My exams', profile: 'Profile', dashboard: 'Welcome to Tester AI', createExam: 'Create tests from your files with ease', start: 'Get started', stats: 'Your statistics', examsCount: 'My tests', success: 'Success rate', completed: 'Completed tests', studyTime: 'Study time', quick: 'Quick tools', settings: 'Settings', api: 'Provider settings', help: 'Help', providerTitle: 'Choose a test source', providerSub: 'Choose the right source for your test', gemini: 'Gemini API', default: 'Default', fastest: 'Best and fastest', openrouter: 'OpenRouter options', save: 'Save selection', upload: 'Upload your file', uploadSub: 'Upload a file from your device', follow: 'Continue', config: 'Test settings', configSub: 'Customize your test to fit your needs', questions: 'Number of questions', difficulty: 'Difficulty', easy: 'Easy', medium: 'Medium', hard: 'Hard', types: 'Question types', tf: 'True or false', multi: 'Multiple choice', direct: 'Multiple select', advanced: 'Advanced options', generate: 'Create test', running: 'Test in progress', question: 'Question', next: 'Next', previous: 'Previous', result: 'Excellent!', resultSub: 'You completed the test successfully', final: 'Final score', correct: 'Correct answers', wrong: 'Wrong answers', time: 'Time spent', download: 'Download result PDF', review: 'Review answers', backHome: 'Back to home', language: 'Language', auto: 'Automatic', english: 'English', arabic: 'العربية'
  }
};

function deviceLanguage() { return navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en'; }
function shuffledIndexes(length) { const a = Array.from({length},(_,i)=>i); for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function gradeLabel(pct, language) { const g = pct>=90?['ممتاز','Excellent']:pct>=80?['جيد جدًا','Very good']:pct>=70?['جيد','Good']:pct>=60?['مقبول','Pass']:pct>=50?['يحتاج مراجعة','Needs review']:['راجع وحاول مجددًا','Review and retry']; return language==='ar'?g[0]:g[1]; }
function formatClock(sec){ const m=String(Math.floor(sec/60)).padStart(2,'0'); const s=String(sec%60).padStart(2,'0'); return `${m}:${s}`; }

async function refreshApplication() {
  sessionStorage.clear();
  if ('caches' in window) {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map((name) => caches.delete(name)));
  }
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  }
  window.location.replace(`${window.location.pathname}?updated=${Date.now()}`);
}

async function getDriveStatus(user) {
  const token = await user.getIdToken();
  const response = await fetch('/api/google-drive-connect', { headers: { Authorization: `Bearer ${token}` }, credentials: 'same-origin' });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'Could not check Google Drive connection.');
  return Boolean(payload.connected);
}

async function beginDriveConnection(user) {
  const token = await user.getIdToken();
  const response = await fetch('/api/google-drive-connect', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, credentials: 'same-origin', body: '{}' });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.authorizationUrl !== 'string') throw new Error(payload.error || 'Could not start Google Drive connection.');
  window.location.assign(payload.authorizationUrl);
}

const DRIVE_MIME_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

async function postAuthenticatedJson(path, user, payload, signal) {
  const token = await user.getIdToken();
  const response = await fetch(path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    credentials: 'same-origin',
    signal,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}

async function uploadDocumentToDrive(file, user, { onProgress, onPhase, isCurrent, setCancel }) {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const mimeType = DRIVE_MIME_TYPES[extension];
  if (!mimeType) throw new Error('Unsupported file type.');
  let request;
  const controller = new AbortController();
  const cancel = () => { controller.abort(); if (request && request.readyState !== XMLHttpRequest.DONE) request.abort(); };
  setCancel(cancel);
  const assertCurrent = () => { if (!isCurrent()) { cancel(); throw new Error('Upload was cancelled.'); } };
  try {
    onPhase('session');
    const session = await postAuthenticatedJson('/api/google-drive-upload', user, { fileName: file.name, mimeType, size: file.size }, controller.signal);
    if (typeof session.uploadId !== 'string' || typeof session.sessionUrl !== 'string') throw new Error('Invalid upload session response.');
    const sessionUrl = new URL(session.sessionUrl);
    if (sessionUrl.protocol !== 'https:' || sessionUrl.hostname !== 'www.googleapis.com') throw new Error('Invalid upload session URL.');
    assertCurrent();
    onPhase('transfer');
    const uploaded = await new Promise((resolve, reject) => {
      request = new XMLHttpRequest();
      request.open('PUT', session.sessionUrl);
      request.timeout = 180_000;
      request.setRequestHeader('Content-Type', mimeType);
      request.upload.onprogress = (event) => { if (event.lengthComputable && isCurrent()) onProgress(Math.round((event.loaded / event.total) * 100)); };
      request.onerror = () => reject(new Error('Could not upload the file to Google Drive.'));
      request.onabort = () => reject(new Error('Upload was cancelled.'));
      request.ontimeout = () => reject(new Error('The upload timed out.'));
      request.onload = () => {
        if (request.status < 200 || request.status >= 300) { reject(new Error('Google Drive rejected the file upload.')); return; }
        try {
          const data = JSON.parse(request.responseText || '{}');
          if (!data.id) throw new Error('Google Drive did not return a file identifier.');
          onProgress(100);
          resolve(data);
        } catch (error) { reject(error); }
      };
      assertCurrent();
      request.send(file);
    });
    assertCurrent();
    onPhase('verify');
    const verified = await postAuthenticatedJson('/api/google-drive-complete', user, { uploadId: session.uploadId, fileId: uploaded.id }, controller.signal);
    if (!verified || verified.fileId !== uploaded.id || verified.mimeType !== mimeType || Number(verified.size) !== file.size || typeof verified.fileName !== 'string') {
      throw new Error('The server did not confirm this file.');
    }
    assertCurrent();
    return verified;
  } finally { setCancel(null); }
}

function App() {
  const [mode, setMode] = useState(() => localStorage.getItem('tester-ai-language-mode') || 'auto');
  const language = mode === 'auto' ? deviceLanguage() : mode;
  const t = useMemo(() => copy[language], [language]);
  const [screen, setScreen] = useState(() => new URLSearchParams(window.location.search).get('admin') === '1' ? 'admin-login' : 'splash');
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminAccessGranted, setAdminAccessGranted] = useState(false);
  const firstAuthEvent = useRef(true);
  const authEventRevision = useRef(0);
  const currentAuthUid = useRef(null);
  const uploadCancelRef = useRef(null);
  const uploadOperationRef = useRef(0);
  const [userStats, setUserStats] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadPhase, setUploadPhase] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [question, setQuestion] = useState(10);
  const [difficulty, setDifficulty] = useState('medium');
  const [providerChoice, setProviderChoice] = useState('gemini');
  const [openRouterModel, setOpenRouterModel] = useState('openrouter/free');
  const [savedExams, setSavedExams] = useState([]);
  const [examsLoading, setExamsLoading] = useState(false);
  const [examsError, setExamsError] = useState('');
  const [activeExam, setActiveExam] = useState(null);
  const [activeQuestions, setActiveQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [examResult, setExamResult] = useState(null);
  const [examAttempts, setExamAttempts] = useState([]);
  const [examBusy, setExamBusy] = useState(false);
  const [examError, setExamError] = useState('');
  const [examNotice, setExamNotice] = useState('');
  const [driveConnected, setDriveConnected] = useState(false);
  const [updateRequired, setUpdateRequired] = useState(false);
  const examStartedAt = useRef(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [questionOrder, setQuestionOrder] = useState([]);
  const [optionOrders, setOptionOrders] = useState({});
  const [elapsed, setElapsed] = useState(0);
  const startExamSession = (questions) => { setQuestionOrder(shuffledIndexes(questions.length)); setOptionOrders(Object.fromEntries(questions.map(q=>[q.questionId, q.type==='true-false'?[0,1]:shuffledIndexes((q.options||[]).length)]))); setCurrentQuestion(0); setElapsed(0); examStartedAt.current = Date.now(); };

  useEffect(() => {
    let active = true;
    const check = () => fetch('/api/app-version', { cache: 'no-store' }).then((response) => response.json()).then((payload) => {
      if (active && payload.release && payload.release !== __APP_RELEASE_ID__ && __APP_RELEASE_ID__ !== 'local-development') setUpdateRequired(true);
    }).catch(() => {});
    check();
    const timer = window.setInterval(check, 120_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const uid = authUser?.uid;
    if (!uid) { setUserStats(null); return undefined; }
    let active = true;
    setUserStats(null);
    getUserStatistics(uid).then((stats) => { if (active) setUserStats(stats); }).catch(() => { if (active) setUserStats(null); });
    return () => { active = false; };
  }, [authUser?.uid]);

  useEffect(() => {
    if (!authUser) { setDriveConnected(false); return undefined; }
    let active = true;
    getDriveStatus(authUser).then((connected) => { if (active) setDriveConnected(connected); }).catch(() => { if (active) setDriveConnected(false); });
    return () => { active = false; };
  }, [authUser?.uid]);

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('drive');
    if (result === 'connected') setExamNotice(language === 'ar' ? 'تم ربط Google Drive الشخصي بنجاح. ملفاتك ستبقى داخل حسابك.' : 'Your personal Google Drive is connected. Your files remain in your account.');
    if (result === 'error') setExamError(language === 'ar' ? 'تعذر ربط Google Drive. حاول مرة أخرى.' : 'Google Drive could not be connected. Try again.');
    if (result) window.history.replaceState({}, '', window.location.pathname);
  }, [language]);

  useEffect(() => {
    const uid = authUser?.uid;
    if (!uid || screen !== 'exams') return undefined;
    let active = true;
    setExamsLoading(true);
    setExamsError('');
    listUserExams(uid)
      .then(items => { if (active) setSavedExams(items); })
      .catch(() => { if (active) setExamsError(language === 'ar' ? 'تعذر تحميل اختباراتك المحفوظة. تحقق من اتصال Firebase ثم أعد المحاولة.' : 'Could not load your saved tests. Check Firebase and retry.'); })
      .finally(() => { if (active) setExamsLoading(false); });
    return () => { active = false; };
  }, [authUser?.uid, screen, language]);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((user) => {
      const revision = ++authEventRevision.current;
      void (async () => {
      const verifiedUser = user?.emailVerified ? user : null;
      let verifiedAdmin = false;
      if (verifiedUser) {
        try { verifiedAdmin = await isAdminUser(verifiedUser); } catch { verifiedAdmin = false; }
      }
      if (revision !== authEventRevision.current) return;
      const nextUid = verifiedUser?.uid || null;
      if (currentAuthUid.current !== nextUid) {
        const hadPreviousUser = currentAuthUid.current !== null;
        uploadOperationRef.current += 1;
        uploadCancelRef.current?.();
        uploadCancelRef.current = null;
        currentAuthUid.current = nextUid;
        setAdminAccessGranted(false);
        setUserStats(null);
        setSavedExams([]);
        setActiveExam(null);
        setActiveQuestions([]);
        setAnswers({});
        setExamResult(null);
        setExamAttempts([]);
        setSelectedFile(null);
        setUploadBusy(false);
        setUploadedFile(null);
        setUploadProgress(0);
        setUploadPhase('');
        setUploadError('');
        if (hadPreviousUser) {
          setAdminAccessGranted(Boolean(verifiedAdmin));
          setScreen(verifiedUser ? (verifiedAdmin ? 'admin-dashboard' : 'dashboard') : (currentScreen => currentScreen === 'admin-login' ? 'admin-login' : 'login'));
        }
      }
      setAuthUser(verifiedUser);
      // Only the initial persisted session may choose the startup screen. Later auth
      // events (including an admin sign-in) must not override the screen selected by
      // the explicit sign-in flow.
      if (firstAuthEvent.current) {
        firstAuthEvent.current = false;
        setAuthReady(true);
        if (verifiedUser) {
          setAdminAccessGranted(Boolean(verifiedAdmin));
          setScreen(verifiedAdmin ? 'admin-dashboard' : 'dashboard');
        }
        else {
          setScreen(currentScreen => currentScreen === 'admin-login' ? 'admin-login' : 'login');
          if (user) void logout();
        }
      }
      })();
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    localStorage.setItem('tester-ai-language-mode', mode);
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    const timer = setTimeout(() => { if (authReady && !authUser) setScreen(currentScreen => currentScreen === 'splash' ? 'login' : currentScreen); }, 1400);
    return () => clearTimeout(timer);
  }, [mode, language, authUser, authReady]);

  useEffect(() => { if (screen !== 'exam') return undefined; const id = window.setInterval(() => setElapsed(Math.floor((Date.now()-(examStartedAt.current||Date.now()))/1000)), 1000); return () => window.clearInterval(id); }, [screen]);

  const handleUpload = async () => {
    if (!selectedFile || uploadBusy) return;
    const user = auth.currentUser;
    if (!user?.emailVerified || user.uid !== authUser?.uid) {
      setUploadError(language === 'ar' ? 'انتهت جلسة الدخول. سجّل الدخول مجددًا.' : 'Your session has expired. Sign in again.');
      return;
    }
    const extension = selectedFile.name.split('.').pop()?.toLowerCase();
    if (!DRIVE_MIME_TYPES[extension] || selectedFile.size < 1 || selectedFile.size > 25 * 1024 * 1024) {
      setUploadError(language === 'ar' ? 'اختر PDF أو Word أو PowerPoint بحجم لا يتجاوز 25 ميغابايت.' : 'Choose a PDF, Word, or PowerPoint file up to 25 MB.');
      return;
    }
    if (!driveConnected) {
      setUploadError(language === 'ar' ? 'اربط Google Drive الشخصي أولاً، ثم عد لإكمال الرفع.' : 'Connect your personal Google Drive first, then return to continue.');
      try { await beginDriveConnection(user); } catch (error) { setUploadError(error instanceof Error ? error.message : 'Could not connect Google Drive.'); }
      return;
    }
    setUploadBusy(true);
    setUploadError('');
    setUploadedFile(null);
    setUploadProgress(0);
    setUploadPhase('session');
    const operation = ++uploadOperationRef.current;
    const isCurrent = () => operation === uploadOperationRef.current
      && auth.currentUser?.uid === user.uid
      && currentAuthUid.current === user.uid;
    const setCancel = (cancel) => {
      if (operation === uploadOperationRef.current) uploadCancelRef.current = cancel;
    };
    try {
      const result = await uploadDocumentToDrive(selectedFile, user, {
        onProgress: (progress) => { if (isCurrent()) setUploadProgress(progress); },
        onPhase: (phase) => { if (isCurrent()) setUploadPhase(phase); },
        isCurrent,
        setCancel,
      });
      if (!isCurrent()) return;
      setUploadedFile(result);
      setUploadProgress(100);
    } catch (error) {
      if (!isCurrent()) return;
      setUploadError(language === 'ar' ? 'تعذّر رفع الملف والتحقق منه. تحقق من إعداد Drive والاتصال ثم حاول مجددًا.' : error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      if (isCurrent()) {
        uploadCancelRef.current = null;
        setUploadBusy(false);
      }
    }
  };

  const cancelUpload = () => {
    uploadOperationRef.current += 1;
    uploadCancelRef.current?.();
    uploadCancelRef.current = null;
    setUploadBusy(false);
    setUploadPhase('');
    setUploadError(language === 'ar' ? 'تم إلغاء الرفع.' : 'Upload cancelled.');
  };

  const handleGenerateExam = async () => {
    const user = auth.currentUser;
    if (!user?.emailVerified || user.uid !== authUser?.uid) {
      setExamError(language === 'ar' ? 'سجّل الدخول ببريد مؤكد قبل إنشاء الاختبار.' : 'Sign in with a verified email before generating a test.');
      return;
    }
    if (!selectedFile || !uploadedFile?.fileId) {
      setExamError(language === 'ar' ? 'ارفع الملف إلى Drive أولاً.' : 'Upload the file to Drive first.');
      return;
    }
    setExamBusy(true); setExamError(''); setExamNotice(''); setExamResult(null);
    try {
      const extracted = await extractDocumentText(selectedFile);
      const extension = selectedFile.name.split('.').pop()?.toLowerCase();
      const generated = await generateExam(user, {
        sourceText: extracted.text,
        title: uploadedFile.fileName,
        sourceFileType: extension,
        sourceFileSize: selectedFile.size,
        fileId: uploadedFile.fileId,
        questionCount: question,
        difficulty,
        provider: providerChoice,
        model: providerChoice === 'openrouter' ? openRouterModel : undefined,
      });
      const questions = Array.isArray(generated.questions) ? generated.questions : [];
      if (!generated.examId || questions.length !== question) throw new Error(language === 'ar' ? 'استجابة إنشاء الاختبار غير مكتملة.' : 'The generation response was incomplete.');
      const exam = { examId: generated.examId, title: uploadedFile.fileName, sourceFileName: uploadedFile.fileName, difficulty, totalQuestions: questions.length, status: 'ready' };
      setActiveExam(exam); setActiveQuestions(questions); setAnswers({}); setExamAttempts([]); setExamResult(null); startExamSession(questions);
      setExamNotice(extracted.truncated ? (language === 'ar' ? 'تم تحليل جزء من الملف ضمن حد النص الآمن؛ الأسئلة مبنية على النص المستخرج.' : 'The source was safely limited; questions use the extracted text excerpt.') : '');
      setSavedExams(current => [exam, ...current.filter(item => item.examId !== exam.examId)]);
      setScreen('exam');
    } catch (cause) {
      const errorCode = cause?.code;
      const arabicMessages = {
        AI_KEYS_MISSING: 'خدمة Gemini غير مهيأة. أضف مفتاح API في إعدادات الخادم.',
        GEMINI_REQUEST_FAILED: 'رفض Gemini الطلب. تحقق من اسم النموذج وصلاحية مفاتيح API. ملفك المرفوع ما زال محفوظًا.',
        AI_QUOTA_EXHAUSTED: 'نفدت حصة جميع مفاتيح Gemini المتاحة. الملف المرفوع ما زال محفوظًا؛ حاول لاحقًا أو أضف مفاتيح احتياطية.',
        AI_KEYS_REJECTED: 'مفاتيح Gemini غير صالحة أو لا تملك الصلاحيات المطلوبة. الملف المرفوع ما زال محفوظًا.',
        AI_REQUEST_TIMEOUT: 'استغرق التوليد وقتًا أطول من المتوقع. الملف المرفوع ما زال محفوظًا؛ أعد المحاولة دون رفعه مجددًا.',
        AI_NETWORK_ERROR: 'تعذر الاتصال بمزود الذكاء الاصطناعي بعد إعادة المحاولة. الملف المرفوع ما زال محفوظًا؛ أعد المحاولة دون رفعه مجددًا.',
        AI_TEMPORARILY_UNAVAILABLE: 'خدمة الذكاء الاصطناعي غير متاحة مؤقتًا بعد إعادة المحاولة. الملف المرفوع ما زال محفوظًا؛ أعد المحاولة دون رفعه مجددًا.',
      };
      const englishMessages = {
        AI_KEYS_MISSING: 'Gemini is not configured. Add an API key in the server environment.',
        GEMINI_REQUEST_FAILED: 'Gemini rejected the request. Check the model name and API key permissions. Your uploaded file is still available.',
        AI_QUOTA_EXHAUSTED: 'All configured Gemini keys are out of quota. Your uploaded file is still available; try again later or add backup keys.',
        AI_KEYS_REJECTED: 'Gemini keys are invalid or lack the required permissions. Your uploaded file is still available.',
        AI_REQUEST_TIMEOUT: 'Generation took too long. Your uploaded file is still available; retry without uploading it again.',
        AI_NETWORK_ERROR: 'The AI provider could not be reached after retries. Your uploaded file is still available; retry without uploading it again.',
        AI_TEMPORARILY_UNAVAILABLE: 'The AI provider is temporarily unavailable after retries. Your uploaded file is still available; retry without uploading it again.',
      };
      const messages = language === 'ar' ? arabicMessages : englishMessages;
      const fallback = cause instanceof Error ? cause.message : (language === 'ar' ? 'تعذر إنشاء الاختبار.' : 'Could not generate the test.');
      const requestReference = cause?.requestId ? ` (${language === 'ar' ? 'مرجع الدعم' : 'Support reference'}: ${cause.requestId})` : '';
      setExamError(`${messages[errorCode] || fallback}${requestReference}`);
    } finally { setExamBusy(false); }
  };

  const openSavedExam = async (exam) => {
    if (!authUser?.uid) return;
    setExamBusy(true); setExamError(''); setExamResult(null);
    try {
      const [questions, attempts] = await Promise.all([
        getExamQuestions(authUser.uid, exam.examId),
        listExamAttempts(authUser.uid, exam.examId),
      ]);
      if (!questions.length) throw new Error(language === 'ar' ? 'لا توجد أسئلة لهذا الاختبار.' : 'This test has no questions.');
      setActiveExam(exam); setActiveQuestions(questions); setExamAttempts(attempts); setAnswers({}); startExamSession(questions);
      setScreen('exam');
    } catch (cause) {
      setExamError(cause instanceof Error ? cause.message : (language === 'ar' ? 'تعذر فتح الاختبار.' : 'Could not open the test.'));
    } finally { setExamBusy(false); }
  };

  const chooseAnswer = (questionId, optionIndex, multiple) => {
    setAnswers(current => {
      const selected = current[questionId] || [];
      const next = multiple
        ? (selected.includes(optionIndex) ? selected.filter(index => index !== optionIndex) : [...selected, optionIndex].sort((a, b) => a - b))
        : [optionIndex];
      return { ...current, [questionId]: next };
    });
  };

  const submitCurrentExam = async () => {
    if (!activeExam || !activeQuestions.length || !authUser) return;
    const unanswered = activeQuestions.find(question => !(answers[question.questionId] || []).length);
    if (unanswered) {
      setExamError(language === 'ar' ? 'أجب عن كل الأسئلة قبل التصحيح.' : 'Answer every question before submitting.');
      return;
    }
    setExamBusy(true); setExamError('');
    try {
      const durationSeconds = Math.max(0, Math.floor((Date.now() - (examStartedAt.current || Date.now())) / 1000));
      const result = await submitExam(authUser, activeExam.examId, answers, durationSeconds);
      setExamResult(result); setExamAttempts(current => [result, ...current]); setScreen('result');
      const freshList = await listUserExams(authUser.uid);
      setSavedExams(freshList);
    } catch (cause) {
      setExamError(cause instanceof Error ? cause.message : (language === 'ar' ? 'تعذر تصحيح الاختبار.' : 'Could not submit the test.'));
    } finally { setExamBusy(false); }
  };

  const retryCurrentExam = () => {
    if (!activeExam || !activeQuestions.length) return;
    setAnswers({}); setExamResult(null); setExamError(''); startExamSession(activeQuestions); setScreen('exam');
  };

  const nav = (next) => {
    const protectedScreens = ['dashboard', 'exams', 'profile', 'provider', 'upload', 'config', 'exam', 'result', 'admin-dashboard'];
    if (protectedScreens.includes(next) && !authUser?.emailVerified) {
      setScreen(next === 'admin-dashboard' ? 'admin-login' : 'login');
      return;
    }
    if (next !== 'admin-dashboard') setAdminAccessGranted(false);
    setScreen(next);
  };
  const icon = { home: '⌂', exams: '▤', profile: '●' };

  if (updateRequired) return <div className="update-wall" role="alert"><div className="update-card"><div className="brand-logo">T</div><span className="eyebrow">TESTER AI · UPDATE</span><h1>{language === 'ar' ? 'إصدار جديد جاهز' : 'A new version is ready'}</h1><p>{language === 'ar' ? 'لأسباب أمنية ولضمان توافق الخدمات، يجب تحديث التطبيق قبل المتابعة.' : 'For security and compatibility, update the app before continuing.'}</p><button className="primary full" onClick={() => void refreshApplication()}>{language === 'ar' ? 'تحديث التطبيق الآن' : 'Update now'} ↻</button></div></div>;
  if (screen === 'splash') return <div className="splash"><div className="splash-content"><div className="brand-logo logo-xl">T</div><span className="splash-kicker">TESTER AI</span><h1>Tester <b>Ai</b></h1><p className="splash-tagline">{t.tagline}</p><p>{t.welcome}</p><div className="splash-loader"><span /></div><small>{language === 'ar' ? 'جارٍ تجهيز تجربتك' : 'Preparing your experience'}</small></div></div>;

  const Header = ({ title, back = true }) => <header className="screen-header">{back && <button className="back" aria-label={language === 'ar' ? 'العودة' : 'Back'} onClick={() => nav('dashboard')}>‹</button>}<h2>{title}</h2><button className="update-app-button" type="button" onClick={() => void refreshApplication()} aria-label={language === 'ar' ? 'تحديث التطبيق ومسح الذاكرة المؤقتة' : 'Update app and clear cache'}><span aria-hidden="true">↻</span>{language === 'ar' ? 'تحديث' : 'Update'}</button></header>;
  const BottomNav = () => <nav className="bottom-nav">{[['home', t.home, 'dashboard'], ['exams', t.exams, 'exams']].map(([key, label, target]) => <button key={key} onClick={() => nav(target)} className={screen === target ? 'active' : ''}><span>{icon[key]}</span>{label}</button>)}</nav>;

  if (['login', 'signup', 'forgot', 'admin-login'].includes(screen)) return <AuthScreen mode={screen} t={t} language={language} onMode={nav} onSuccess={(user) => { setAuthUser(user); if (screen === 'admin-login') { setAdminAccessGranted(true); setScreen('admin-dashboard'); } else { setAdminAccessGranted(false); setScreen('dashboard'); } }} />;

  if (screen === 'admin-dashboard') {
    if (!authUser?.emailVerified || !adminAccessGranted) return <AuthScreen mode="admin-login" t={t} language={language} onMode={nav} onSuccess={(user) => { setAuthUser(user); setAdminAccessGranted(true); setScreen('admin-dashboard'); }} />;
    return <AdminDashboard t={t} language={language} user={authUser} onLogout={async () => { await logout(); setAuthUser(null); setAdminAccessGranted(false); setScreen('login'); }} />;
  }

  if (screen === 'dashboard') return <div className="phone-page"><Header title={t.brand} back={false} /><div className="dashboard-actions"><button className="admin-link" onClick={() => nav('admin-login')}>♙ {language === 'ar' ? 'لوحة الإدارة' : 'Admin'}</button><button className="logout-link" onClick={refreshApplication}>↻ {language === 'ar' ? 'تحديث' : 'Update'}</button><button className="logout-link" onClick={async () => { await logout(); setAuthUser(null); setAdminAccessGranted(false); setScreen('login'); }}>↪ {language === 'ar' ? 'خروج' : 'Logout'}</button></div><section className="drive-status-banner"><span className={driveConnected ? 'status-dot connected' : 'status-dot'} /><div><b>{driveConnected ? (language === 'ar' ? 'Google Drive متصل' : 'Google Drive connected') : (language === 'ar' ? 'اربط Google Drive الشخصي' : 'Connect your personal Google Drive')}</b><small>{driveConnected ? (language === 'ar' ? 'ملفاتك تُرفع إلى حسابك أنت فقط.' : 'Your files go to your account only.') : (language === 'ar' ? 'مطلوب قبل رفع الملفات.' : 'Required before uploading files.')}</small></div>{!driveConnected && <button className="text-button" onClick={() => beginDriveConnection(auth.currentUser)}>{language === 'ar' ? 'ربط' : 'Connect'}</button>}</section><section className="dash-hero"><div><p>{t.dashboard}</p><h1>{t.createExam}</h1><button className="yellow" onClick={() => nav('upload')}>{t.start} <span>→</span></button></div><div className="brand-logo logo-dashboard">T</div></section><h2 className="section-title">{t.stats}</h2><div className="stat-grid"><Stat value={userStats ? userStats.totalExamsCreated : '—'} label={t.examsCount} /><Stat value={userStats ? `${userStats.averageScore}%` : '—'} label={t.success} /><Stat value={userStats ? userStats.totalExamsCompleted : '—'} label={t.completed} /><Stat value={userStats ? `${Math.round(userStats.totalStudyTimeSeconds / 3600)}h` : '—'} label={t.studyTime} /></div><BottomNav /></div>;

  if (screen === 'exams') return <div className="phone-page"><Header title={t.exams} /><section className="exam-library-intro"><span>{language === 'ar' ? 'مكتبتك الشخصية' : 'YOUR LIBRARY'}</span><h1>{language === 'ar' ? 'اختباراتك' : 'My tests'}</h1><p>{language === 'ar' ? 'كل اختبار تنشئه من ملفاتك يُحفظ في حسابك، ويمكنك العودة إليه والمحاولة من جديد.' : 'Tests generated from your files are saved to your account and can be retried later.'}</p></section>{examError && <p className="exam-error" role="alert">{examError}</p>}{examsError && <p className="exam-error" role="alert">{examsError}<button className="link-button" onClick={() => { setScreen('dashboard'); window.setTimeout(() => setScreen('exams'), 0); }}>{language === 'ar' ? 'إعادة المحاولة' : 'Retry'}</button></p>}{examsLoading ? <div className="exam-empty" role="status">{language === 'ar' ? 'جارٍ تحميل اختباراتك…' : 'Loading your tests…'}</div> : savedExams.length ? <div className="exam-library-list">{savedExams.map(exam => <article className="saved-exam-card" key={exam.examId}><div className="saved-exam-mark">▤</div><div className="saved-exam-copy"><b title={exam.title}>{exam.title || (language === 'ar' ? 'اختبار جديد' : 'New test')}</b><small>{exam.totalQuestions || 0} {language === 'ar' ? 'سؤالاً' : 'questions'} · {exam.difficulty || 'medium'} · {exam.status === 'completed' ? (language === 'ar' ? 'مكتمل' : 'Completed') : (language === 'ar' ? 'جاهز' : 'Ready')}</small></div><button className="outline" disabled={examBusy} onClick={() => void openSavedExam(exam)}>{language === 'ar' ? 'فتح' : 'Open'} ←</button></article>)}</div> : <div className="exam-empty"><div className="admin-empty-mark">▤</div><b>{language === 'ar' ? 'لا توجد اختبارات محفوظة بعد' : 'No saved tests yet'}</b><p>{language === 'ar' ? 'ابدأ بملف PDF أو DOCX أو PPTX، وسنحوّل محتواه إلى أسئلة فعلية.' : 'Start with a PDF, DOCX, or PPTX file and turn its content into a real test.'}</p></div>}<button className="primary full" onClick={() => { setExamError(''); setSelectedFile(null); setUploadedFile(null); nav('upload'); }}>{t.start}</button><BottomNav /></div>;

  if (screen === 'profile') return <div className="phone-page"><Header title={t.profile} /><section className="admin-panel profile-card"><div className="admin-avatar">{(authUser?.displayName || authUser?.email || 'U').slice(0, 1).toUpperCase()}</div><h2>{authUser?.displayName || (language === 'ar' ? 'حسابي' : 'My account')}</h2><p>{authUser?.email || ''}</p><span className="secure-label"><i className="secure-dot" />{language === 'ar' ? 'البريد الإلكتروني مؤكد' : 'Email verified'}</span></section><label className="field-label">{t.language}</label><div className="segmented">{[['auto',t.auto],['ar',t.arabic],['en',t.english]].map(([k,l])=><button type="button" key={k} className={mode===k?'selected':''} onClick={()=>setMode(k)}>{l}</button>)}</div><button className="outline full" onClick={async () => { await logout(); setAuthUser(null); setAdminAccessGranted(false); setScreen('login'); }}>{language === 'ar' ? 'تسجيل الخروج' : 'Sign out'}</button><BottomNav /></div>;

  if (screen === 'provider') return <div className="phone-page provider-page">
    <Header title={t.providerTitle} />
    <p className="center-muted">{t.providerSub}</p>
    <button type="button" aria-pressed={providerChoice === 'gemini'} className={`provider-card gemini-provider ${providerChoice === 'gemini' ? 'selected' : ''}`} onClick={() => setProviderChoice('gemini')}>
      <span className="provider-icon">G</span>
      <span className="provider-card-copy"><b>Gemini API</b><small className="provider-server-badge">Basic Server</small><small>{t.default} · {t.fastest}</small></span>
      <span className="check" aria-hidden="true">{providerChoice === 'gemini' ? '✓' : '○'}</span>
    </button>
    <button type="button" aria-pressed={providerChoice === 'openrouter'} className={`provider-card openrouter-provider ${providerChoice === 'openrouter' ? 'selected' : ''}`} onClick={() => setProviderChoice('openrouter')}>
      <span className="provider-icon">◈</span>
      <span className="provider-card-copy"><b>OpenRouter</b><small>{language === 'ar' ? 'اختر النموذج يدويًا' : 'Choose a model manually'}</small></span>
      <span className="check" aria-hidden="true">{providerChoice === 'openrouter' ? '✓' : '○'}</span>
    </button>
    {providerChoice === 'openrouter' && <>
      <section className="server-pool" aria-label={language === 'ar' ? 'خوادم OpenRouter' : 'OpenRouter server pool'}>
        <div className="server-pool-heading"><span className="server-pool-icon">⌘</span><span><b>{language === 'ar' ? 'خوادم OpenRouter' : 'OpenRouter servers'}</b><small>{language === 'ar' ? 'ست خانات آمنة على الخادم' : 'Six secure server-side slots'}</small></span><span className="server-pool-count">6 SLOTS</span></div>
        <div className="server-pool-grid">{Array.from({ length: 6 }, (_, index) => <div className="server-slot" key={index}><span className="server-slot-icon">{String(index).padStart(2, '0')}</span><b>Server {index}</b></div>)}</div>
        <p>{language === 'ar' ? 'تظهر أسماء الخوادم فقط؛ قيم المفاتيح وتفاصيلها لا تُعرض في الواجهة.' : 'Server labels only. Key values and secret details are never shown here.'}</p>
      </section>
      <div className="model-picker-heading"><span className="model-picker-icon">◇</span><span><b>{language === 'ar' ? 'نموذج الذكاء الاصطناعي' : 'AI model'}</b><small>{language === 'ar' ? 'اختيار يدوي · الافتراضي مجاني' : 'Manual selection · free default'}</small></span></div>
      <label className="visually-hidden" htmlFor="openrouter-model">{language === 'ar' ? 'اختر النموذج' : 'Select model'}</label>
      <select id="openrouter-model" className="provider-model-select" value={openRouterModel} onChange={(event) => setOpenRouterModel(event.target.value)}>{OPENROUTER_MODELS.map(({ id, label }) => <option key={id} value={id}>{label}{id === 'openrouter/free' ? ' · Default' : ''}</option>)}</select>
    </>}
    <div className="safe-note"><span aria-hidden="true">▣</span>{language === 'ar' ? 'المفاتيح محفوظة بأمان على الخادم ولا تُرسل إلى المتصفح.' : 'API keys stay securely on the server and are never sent to your browser.'}</div>
    <button className="primary full bottom-action" onClick={() => nav('upload')}>{t.save} ✓</button>
  </div>;

  if (screen === 'upload') return (
    <div className="phone-page">
      <Header title={t.upload} />
      <p className="center-muted">{t.uploadSub}</p>
      <div className="upload-box">
        <div className="upload-icon">↥</div><h2>{t.upload}</h2>
        <p>{language === 'ar' ? 'اختر مستندًا خاصًا بك. يُرفع مباشرة إلى Google Drive بعد التحقق من جلستك.' : 'Choose a document. It uploads directly to Google Drive after your session is verified.'}</p>
        <div className="file-types"><span>PDF</span><span>DOCX</span><span>PPTX</span></div>
        <input className="file-input" type="file" accept=".pdf,.docx,.pptx" disabled={uploadBusy} onChange={(event) => { const file = event.target.files?.[0] || null; setSelectedFile(file); setUploadedFile(null); setUploadError(''); setUploadProgress(0); setUploadPhase(''); }} />
        {selectedFile && <p className="selected-file" title={selectedFile.name}>{selectedFile.name} · {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</p>}
        {uploadBusy && <div className="upload-progress" role="status"><progress max="100" value={uploadProgress} /><span>{uploadPhase === 'session' ? (language === 'ar' ? 'إنشاء جلسة آمنة…' : 'Preparing secure session…') : uploadPhase === 'verify' ? (language === 'ar' ? 'التحقق من الملف…' : 'Verifying file…') : `${uploadProgress}%`}</span><button className="link-button cancel-upload" onClick={cancelUpload}>{language === 'ar' ? 'إلغاء' : 'Cancel'}</button></div>}
        {uploadError && <p className="upload-error" role="alert">{uploadError}</p>}
        {uploadedFile && <p className="upload-success" role="status">{language === 'ar' ? `تم رفع ${uploadedFile.fileName} والتحقق منه في Drive. تابع لاستخراج النص وإنشاء اختبارك.` : `${uploadedFile.fileName} uploaded and verified in Drive. Continue to extract the text and generate your test.`}</p>}
      </div>
      <button className="primary full bottom-action" disabled={!selectedFile || uploadBusy} onClick={() => uploadedFile ? nav('config') : void handleUpload()}>{uploadBusy ? (language === 'ar' ? 'جارٍ الرفع…' : 'Uploading…') : uploadedFile ? (language === 'ar' ? 'متابعة إلى إعداد الاختبار' : 'Continue to test settings') : (language === 'ar' ? 'رفع آمن إلى Drive' : 'Upload securely to Drive')}</button>
    </div>
  );

  if (screen === 'config') return <div className="phone-page"><Header title={t.config} /><p className="center-muted">{t.configSub}</p><div className="config-source"><span>▤</span><div><b>{selectedFile?.name || (language === 'ar' ? 'لم يتم اختيار ملف' : 'No file selected')}</b><small>{providerChoice === 'gemini' ? 'Gemini' : openRouterModel} · {question} {language === 'ar' ? 'سؤال' : 'questions'}</small></div></div><label className="field-label">{t.questions}</label><div className="stepper"><button type="button" onClick={() => setQuestion(Math.max(5, question - 5))}>−</button><b>{question}</b><button type="button" onClick={() => setQuestion(Math.min(50, question + 5))}>+</button></div><label className="field-label">{t.difficulty}</label><div className="segmented">{[['easy', t.easy], ['medium', t.medium], ['hard', t.hard]].map(([key, label]) => <button type="button" className={difficulty === key ? 'selected' : ''} key={key} onClick={() => setDifficulty(key)}>{label}</button>)}</div><p className="muted">{language === 'ar' ? 'سننشئ أسئلة اختيار واحد ومتعدد وصح/خطأ من النص المستخرج. الحد 50 سؤالاً، ولا يُرسل مفتاح الإجابات للمتصفح.' : 'Single-choice, multiple-select, and true/false questions will be generated from the extracted text. Up to 50 questions; answer keys stay server-side.'}</p>{examNotice && <p className="auth-notice">{examNotice}</p>}{examError && <p className="exam-error" role="alert">{examError}</p>}<button className="primary full bottom-action" disabled={examBusy || !uploadedFile} onClick={() => void handleGenerateExam()}>{examBusy ? <><span className="spinner" />{language === 'ar' ? 'جارٍ إنشاء الاختبار…' : 'Generating your exam…'}</> : t.generate}</button>{examBusy && <div className="gen-progress" role="status"><span>{language === 'ar' ? 'نقرأ ملفك ونبني أسئلة من محتواه فقط…' : 'Reading your file and building questions from its content…'}</span><div className="track"><span /></div></div>}</div>;

  if (screen === 'exam') { const ordered = (questionOrder.length===activeQuestions.length?questionOrder:activeQuestions.map((_,i)=>i)).map(i=>activeQuestions[i]).filter(Boolean); const item = ordered[Math.min(currentQuestion, Math.max(0,ordered.length-1))]; const answeredCount = ordered.filter(q=>(answers[q.questionId]||[]).length).length; const pct = ordered.length?Math.round((answeredCount/ordered.length)*100):0; return <div className="phone-page exam-page"><Header title={t.running} /><section className="live-exam-heading"><span>{language === 'ar' ? 'اختبارك من ملفك' : 'GENERATED FROM YOUR FILE'}</span><h1>{activeExam?.title || selectedFile?.name}</h1><p>{activeQuestions.length} {language === 'ar' ? 'سؤالاً · التصحيح على الخادم' : 'questions · graded on the server'}</p></section>
  <div className="exam-toolbar"><span className="exam-timer" aria-label={language==='ar'?'الوقت المنقضي':'Elapsed time'}>◷ {formatClock(elapsed)}</span><span>{answeredCount}/{ordered.length} {language==='ar'?'تمت إجابتها':'answered'}</span><span>{pct}%</span></div>
  <div className="exam-progressbar" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100"><span style={{width:`${pct}%`}} /></div>
  {examError && <p className="exam-error" role="alert">{examError}</p>}{examNotice && <p className="auth-notice">{examNotice}</p>}
  <nav className="question-navigator" aria-label={language==='ar'?'التنقل بين الأسئلة':'Question navigation'}>{ordered.map((q,i)=><button type="button" key={q.questionId} className={`${i===currentQuestion?'current':''} ${(answers[q.questionId]||[]).length?'answered':''}`} onClick={()=>setCurrentQuestion(i)}>{i+1}</button>)}</nav>
  {item && (()=>{ const selected=answers[item.questionId]||[]; const multi=item.type==='multiple'; const opts=(optionOrders[item.questionId]||(item.options||[]).map((_,i)=>i)); return <fieldset className="exam-question exam-question-single" key={item.questionId}><legend>{currentQuestion+1}. {item.text}<small>{item.type==='true-false'?(language==='ar'?'صح أو خطأ':'True or false'):multi?(language==='ar'?'اختر كل الإجابات الصحيحة':'Select all that apply'):(language==='ar'?'اختيار واحد':'Single choice')}</small></legend><div className="exam-option-list">{opts.map((optionIndex)=>{ const option=item.options[optionIndex]; return <button type="button" key={`${item.questionId}-${optionIndex}`} aria-pressed={selected.includes(optionIndex)} className={`exam-option ${selected.includes(optionIndex)?'selected':''}`} onClick={()=>chooseAnswer(item.questionId,optionIndex,multi)}><span>{selected.includes(optionIndex)?'✓':(multi?'□':'○')}</span>{option}</button>; })}</div></fieldset>; })()}
  <div className="exam-nav-actions"><button className="outline" disabled={currentQuestion===0} onClick={()=>setCurrentQuestion(Math.max(0,currentQuestion-1))}>{t.previous}</button><button className="outline" disabled={currentQuestion>=ordered.length-1} onClick={()=>setCurrentQuestion(Math.min(ordered.length-1,currentQuestion+1))}>{t.next}</button></div>
  <button className="primary full" disabled={examBusy || !activeQuestions.length} onClick={() => void submitCurrentExam()}>{examBusy ? (language === 'ar' ? 'جارٍ التصحيح…' : 'Submitting…') : (language === 'ar' ? 'تقديم الاختبار وتصحيحه' : 'Submit and grade')} ✓</button><button className="outline full" onClick={() => nav('exams')}>{language === 'ar' ? 'العودة إلى اختباراتي' : 'Back to my tests'}</button></div>; }

  if (screen === 'result') return <div className="phone-page result-page"><Header title={t.result} /><div className="score-ring"><strong>{examResult?.percentage ?? 0}%</strong><small>{gradeLabel(examResult?.percentage ?? 0, language)}</small></div><h1>{activeExam?.title}</h1><p>{language === 'ar' ? `أجبت إجابة صحيحة عن ${examResult?.correctAnswers ?? 0} من ${examResult?.totalQuestions ?? activeQuestions.length} سؤالاً.` : `${examResult?.correctAnswers ?? 0} of ${examResult?.totalQuestions ?? activeQuestions.length} correct.`}</p><div className="result-grid"><Stat value={examResult?.correctAnswers ?? 0} label={t.correct} /><Stat value={examResult?.incorrectAnswers ?? 0} label={t.wrong} /><Stat value={`${examResult?.durationSeconds ?? 0}s`} label={t.time} /></div><div className="exam-review-list">{activeQuestions.map((item, index) => { const review = examResult?.review?.[item.questionId]; const correct = Array.isArray(review?.correct) ? review.correct : []; const selected = Array.isArray(review?.selected) ? review.selected : []; return <article className="exam-review-question" key={item.questionId}><b>{index + 1}. {item.text}</b><div className="exam-option-list">{(item.options || []).map((option, optionIndex) => <div key={optionIndex} className={`exam-option review-option ${correct.includes(optionIndex) ? 'correct' : selected.includes(optionIndex) ? 'incorrect' : ''}`}>{correct.includes(optionIndex) ? '✓ ' : selected.includes(optionIndex) ? '× ' : ''}{option}</div>)}</div><small>{review?.isCorrect ? (language === 'ar' ? 'إجابة صحيحة' : 'Correct') : (language === 'ar' ? 'راجع الإجابة الصحيحة أعلاه' : 'Review the correct answer above')}</small>{(review?.explanation || item.explanation) && <p className="review-explanation">{review?.explanation || item.explanation}</p>}</article>; })}</div><button className="primary full" onClick={retryCurrentExam}>{language === 'ar' ? 'محاولة الاختبار مرة أخرى' : 'Try again'}</button><button className="outline full" onClick={() => nav('exams')}>{language === 'ar' ? 'العودة إلى اختباراتي' : 'Back to my tests'}</button></div>;

  return <div className="phone-page"><Header title={t.home} /><button className="primary full" onClick={() => nav('dashboard')}>{t.backHome}</button></div>;
}

function AuthScreen({ mode, t, language, onMode, onSuccess }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [verificationPending, setVerificationPending] = useState(false);
  const [touched, setTouched] = useState({});
  const [success, setSuccess] = useState(false);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordValid = password.length >= 6;
  const isAdmin = mode === 'admin-login';
  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';
  const nameValid = !isSignup || name.trim().length >= 2;

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true); setError(''); setNotice('');
    try {
      if (isForgot) {
        await resetPassword(email);
        setNotice(language === 'ar' ? 'تم إرسال رابط استعادة كلمة المرور إلى بريدك.' : 'Password reset link sent to your email.');
      } else if (isSignup) {
        await register(email, password, name);
        setVerificationPending(true);
        setNotice(language === 'ar' ? 'أُنشئ الحساب وأُرسل طلب رسالة التأكيد. راجع الوارد والرسائل غير المرغوب فيها، ويمكنك إعادة الإرسال من هنا.' : 'The account was created and a verification email was requested. Check your inbox and spam folder; you can resend it here.');
      } else {
        const user = await login(email, password);
        if (isAdmin && !(await isAdminUser(user))) {
          await logout();
          throw new Error('ADMIN_UNAUTHORIZED');
        }
        setSuccess(true); window.setTimeout(() => onSuccess(user), 650);
      }
    } catch (value) {
      if (value instanceof Error && value.message === 'EMAIL_NOT_VERIFIED') setVerificationPending(true);
      if (auth.currentUser && !auth.currentUser.emailVerified && auth.currentUser.email?.trim().toLowerCase() === email.trim().toLowerCase()) setVerificationPending(true);
      setError(authErrorMessage(value, language));
    } finally { setLoading(false); }
  };

  const resend = async () => {
    setLoading(true); setError(''); setNotice('');
    try {
      await resendVerificationEmail(email, password);
      setVerificationPending(true);
      setNotice(language === 'ar' ? 'قبلت Firebase طلب إعادة الإرسال. افحص الوارد والرسائل غير المرغوب فيها، وتأكد أن البريد مكتوب بصورة صحيحة.' : 'Firebase accepted the resend request. Check your inbox and spam folder, and confirm the email address is correct.');
    } catch (value) { setError(authErrorMessage(value, language)); }
    finally { setLoading(false); }
  };

  const checkVerification = async () => {
    setLoading(true); setError(''); setNotice('');
    try {
      const user = await refreshVerifiedLogin(email, password);
      if (!user) {
        setVerificationPending(true);
        setNotice(language === 'ar' ? 'لم يظهر التأكيد بعد. افتح رابط الرسالة أولاً، ثم حاول التحقق مجدداً.' : 'Verification is not visible yet. Open the email link, then check again.');
        return;
      }
      if (isAdmin && !(await isAdminUser(user))) {
        await logout();
        throw new Error('ADMIN_UNAUTHORIZED');
      }
      onSuccess(user);
    } catch (value) { setError(authErrorMessage(value, language)); }
    finally { setLoading(false); }
  };

  const title = isAdmin ? (language === 'ar' ? 'دخول لوحة الإدارة' : 'Admin dashboard login') : isSignup ? t.create : isForgot ? t.forgot : t.login;
  const subtitle = isAdmin ? (language === 'ar' ? 'هذه الصفحة مخصصة للمشرفين المصرح لهم فقط.' : 'This area is restricted to authorized administrators.') : isSignup ? (language === 'ar' ? 'أنشئ حسابك وابدأ رحلتك التعليمية.' : 'Create your account and start learning.') : isForgot ? (language === 'ar' ? 'سنرسل رابطًا آمنًا إلى بريدك الإلكتروني.' : 'We will send a secure link to your email.') : t.welcomeSub;

  return <div className="phone-page auth-page"><div className={`auth-banner ${isAdmin ? 'admin-banner' : ''}`}><div className="brand-logo">T</div><h1>{isAdmin ? 'Tester <b>Admin</b>' : <>Tester <b>Ai</b></>}</h1>{!isAdmin && <strong className="auth-tagline">{t.tagline}</strong>}<p>{subtitle}</p></div><h2>{title}</h2>{notice && <p className="auth-notice" role="status">{notice}</p>}<p className="muted">{isAdmin ? (language === 'ar' ? 'استخدم حساب Firebase المصرح له' : 'Use an authorized Firebase account') : ''}</p><form onSubmit={submit} className="auth-form">{isSignup && <><input required minLength="2" maxLength="100" className={touched.name && !nameValid ? 'invalid' : ''} value={name} onBlur={() => setTouched(v => ({...v, name:true}))} onChange={(event) => setName(event.target.value)} placeholder={language === 'ar' ? 'الاسم الكامل' : 'Full name'} autoComplete="name" />{touched.name && !nameValid && <p className="field-error">{language === 'ar' ? 'اكتب اسمك الكامل.' : 'Enter your full name.'}</p>}</>}{<><input required type="email" className={touched.email && !emailValid ? 'invalid' : ''} value={email} onBlur={() => setTouched(v => ({...v, email:true}))} onChange={(event) => setEmail(event.target.value)} placeholder={isAdmin ? (language === 'ar' ? 'البريد الإلكتروني للمشرف' : 'Admin email') : t.email} autoComplete="email" />{touched.email && !emailValid && <p className="field-error">{language === 'ar' ? 'اكتب بريدًا إلكترونيًا صحيحًا.' : 'Enter a valid email address.'}</p>}</>}{!isForgot && <div className="password-field"><input required minLength="6" className={touched.password && !passwordValid ? 'invalid' : ''} type={showPassword ? 'text' : 'password'} value={password} onBlur={() => setTouched(v => ({...v, password:true}))} onChange={(event) => setPassword(event.target.value)} placeholder={isAdmin ? (language === 'ar' ? 'كلمة مرور المشرف' : 'Admin password') : t.password} autoComplete={isSignup ? 'new-password' : 'current-password'} /><button type="button" onClick={() => setShowPassword(!showPassword)}aria-label={language === 'ar' ? (showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور') : (showPassword ? 'Hide password' : 'Show password')}>{showPassword ? '◉' : '○'}</button></div>}{!isForgot && touched.password && !passwordValid && <p className="field-error">{language === 'ar' ? 'كلمة المرور 6 أحرف على الأقل.' : 'Password must be at least 6 characters.'}</p>}{error && <p className="auth-error" role="alert">{error}</p>}{success && <div className="auth-success" role="status"><div className="tick">✓</div><b>{language === 'ar' ? 'أهلًا بك في Tester AI' : 'Welcome to Tester AI'}</b></div>}<button disabled={loading || success || !emailValid || (!isForgot && !passwordValid) || !nameValid} className="primary full">{loading ? <><span className="spinner" />{language === 'ar' ? 'جارٍ التحقق…' : 'Please wait…'}</> : isForgot ? (language === 'ar' ? 'إرسال الرابط' : 'Send reset link') : isAdmin ? (language === 'ar' ? 'دخول المشرف' : 'Admin sign in') : isSignup ? t.create : t.enter} <span>→</span></button></form>{verificationPending && <section className="verification-actions" aria-label={language === 'ar' ? 'إجراءات تأكيد البريد' : 'Email verification actions'}><p>{language === 'ar' ? 'الحساب غير المؤكد لا يستطيع استخدام التطبيق. بعد فتح رابط البريد، اضغط التحقق للمتابعة.' : 'Unverified accounts cannot use the app. Open the email link, then check your verification status here.'}</p><button className="outline full" disabled={loading || !email || !password} onClick={resend}>{loading ? '…' : language === 'ar' ? 'إعادة إرسال رسالة التأكيد' : 'Resend verification email'}</button><button className="primary full" disabled={loading || !email || !password} onClick={checkVerification}>{language === 'ar' ? 'تحققت من بريدي — متابعة' : 'I verified my email — continue'}</button></section>}{!isAdmin && !isForgot && <><div className="or"><span />{t.or}<span /></div><button className="outline full" onClick={async () => { setError(''); try { const user = await loginWithGoogle(); onSuccess(user); } catch (value) { if (value instanceof Error && value.message === 'EMAIL_NOT_VERIFIED') setVerificationPending(true); setError(authErrorMessage(value, language)); } }}>◉ &nbsp; {t.google}</button></>}{!isAdmin && <button className="link-button" onClick={() => onMode(isForgot ? 'login' : isSignup ? 'login' : 'signup')}>{isForgot ? t.login : isSignup ? t.login : t.create}</button>}{!isAdmin && !isForgot && <button className="link-button" onClick={() => onMode('forgot')}>{t.forgot}</button>}{!isAdmin && <button className="admin-entry" onClick={() => onMode('admin-login')}>{language === 'ar' ? 'دخول لوحة الإدارة' : 'Admin dashboard login'}</button>}{isAdmin && <button className="link-button" onClick={() => onMode('login')}>{language === 'ar' ? 'العودة لتسجيل المستخدم' : 'Back to user login'}</button>}</div>;
}

function AdminDashboard({ t, language, user, onLogout }) {
  const ar = language === 'ar';
  const [providerStatus, setProviderStatus] = useState(null);
  const [providerTest, setProviderTest] = useState({ loading: false, result: null });
  const refreshProviderStatus = async () => {
    const token = await user.getIdToken();
    const response = await fetch('/api/openrouter-status', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, credentials: 'same-origin', body: '{}' });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not load provider status.');
    setProviderStatus(result);
  };
  useEffect(() => { let active = true; refreshProviderStatus().catch(() => { if (active) setProviderStatus(null); }); return () => { active = false; }; }, [user]);
  const runOpenRouterTest = async () => {
    setProviderTest({ loading: true, result: null });
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/test-openrouter', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, credentials: 'same-origin', body: '{}' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok && !Array.isArray(result.results)) throw new Error(result.error || (ar ? 'فشل اختبار الاتصال.' : 'Connection test failed.'));
      const succeeded = result.results.filter((item) => item.status === 'success').length;
      const failed = result.results.filter((item) => item.status === 'failed').length;
      const notTested = result.results.filter((item) => item.status === 'not_tested').length;
      const message = ar
        ? `اكتمل فحص المفاتيح: ${succeeded} ناجح، ${failed} فاشل، ${notTested} لم يُختبر${notTested ? ' بسبب حد الحساب المشترك.' : '.'}`
        : `Key diagnostics complete: ${succeeded} succeeded, ${failed} failed, ${notTested} not tested${notTested ? ' due to the shared account limit.' : '.'}`;
      setProviderTest({ loading: false, result: { ok: Boolean(result.ok), message, results: result.results } });
      await refreshProviderStatus().catch(() => {});
    } catch (error) {
      setProviderTest({ loading: false, result: { ok: false, message: error?.message || (ar ? 'تعذر اختبار اتصال OpenRouter.' : 'Could not test OpenRouter connection.') } });
    }
  };
  const navItems = ar
    ? [['▦', 'نظرة عامة', true], ['♙', 'المستخدمون', false], ['◇', 'مزودات الذكاء الاصطناعي', false], ['⌁', 'الأمان والسجلات', false]]
    : [['▦', 'Overview', true], ['♙', 'Users', false], ['◇', 'AI providers', false], ['⌁', 'Security & logs', false]];
  const stats = ar
    ? [['إجمالي المستخدمين', '—', 'لا توجد خدمة إحصاءات موصولة'], ['الاختبارات المنشأة', '—', 'لا توجد خدمة إحصاءات موصولة'], ['مزودات الذكاء الاصطناعي', '—', 'الخادم غير مهيأ بعد'], ['حالة العمليات', '—', 'بانتظار ربط الخدمات']]
    : [['Total users', '—', 'Analytics API not connected'], ['Tests generated', '—', 'Analytics API not connected'], ['AI providers', '—', 'Server not configured'], ['Service health', '—', 'Awaiting service setup']];
  const actions = ar
    ? [['♙', 'حسابات المستخدمين', 'ربط واجهة إدارة آمنة قبل عرض بيانات الحسابات.'], ['◇', 'مفاتيح ومزودات الذكاء', 'تُدار مفاتيح المزود من متغيرات Vercel السرية فقط.'], ['⌁', 'السجل الأمني', 'تُعرض الأحداث بعد تهيئة تسجيل الخادم ومراقبته.']]
    : [['♙', 'User accounts', 'Connect a protected admin service before showing accounts.'], ['◇', 'AI keys & providers', 'Provider secrets belong in Vercel environment variables only.'], ['⌁', 'Security log', 'Events appear after server-side monitoring is configured.']];
  return <div className="admin-layout">
    <aside className="admin-sidebar">
      <div className="admin-brand"><div className="brand-logo">T</div><div><strong>Tester AI</strong><small>{ar ? 'مساحة الإدارة' : 'Admin workspace'}</small></div></div>
      <p className="admin-side-label">{ar ? 'مساحة العمل' : 'WORKSPACE'}</p>
      <nav className="admin-nav" aria-label={ar ? 'قائمة الإدارة' : 'Admin navigation'}>
        {navItems.map(([symbol, label, active]) => <button key={label} className={`admin-nav-item ${active ? 'current' : ''}`} disabled={!active} aria-current={active ? 'page' : undefined}><span className="nav-symbol">{symbol}</span>{label}</button>)}
      </nav>
      <div className="admin-side-foot"><span className="secure-label"><i className="secure-dot" />{ar ? 'جلسة مشرف مؤكدة' : 'Verified admin session'}</span><small>{ar ? 'يتم فرض الصلاحيات من Firebase Rules.' : 'Access is enforced by Firebase Rules.'}</small></div>
    </aside>
    <main className="admin-main">
      <header className="admin-topbar"><div><p className="admin-breadcrumb">Tester AI / {ar ? 'الإدارة' : 'Administration'}</p><h1>{ar ? 'نظرة عامة' : 'Overview'}</h1></div><div className="admin-top-actions"><div className="admin-avatar" aria-label={ar ? 'مشرف' : 'Administrator'}>A</div><button className="admin-logout" onClick={onLogout}>↪ {ar ? 'تسجيل الخروج' : 'Sign out'}</button></div></header>
      <div className="admin-content">
        <section className="admin-hero"><div><span>TESTER AI · ADMIN</span><h2>{ar ? 'مركز التحكم' : 'Control center'}</h2><p>{ar ? 'نظرة واضحة على حالة المنصة. لا تُعرض بيانات وهمية عند عدم توصيل الخدمات.' : 'A clear view of platform status. No placeholder metrics are presented as live data.'}</p></div><div className="admin-session-tag">✓ {ar ? 'تم التحقق من الجلسة' : 'Session verified'}</div></section>
        <section className="admin-stats" aria-label={ar ? 'ملخص المنصة' : 'Platform summary'}>{stats.map(([label, value, note]) => <article className="admin-stat" key={label}><span className="admin-stat-label">{label}</span><strong>{value}</strong><small>{note}</small></article>)}</section>
        <h2 className="admin-section-title">{ar ? 'حالة الخدمات' : 'Service status'}</h2>
        <div className="admin-overview-grid">
          <section className="admin-panel"><div className="admin-panel-head"><h3>{ar ? 'التجهيزات الأساسية' : 'Core configuration'}</h3><small>{ar ? 'قائمة متطلبات النشر الحي' : 'Live deployment requirements'}</small></div>
            <div className="admin-status-row"><span className="admin-status-name"><i className="admin-status-mark">✓</i>{ar ? 'تأكيد البريد' : 'Email verification'}</span><span className="admin-status-value">{ar ? 'مفروض' : 'Enforced'}</span></div>
            <div className="admin-status-row"><span className="admin-status-name"><i className="admin-status-mark">◇</i>Gemini</span><span className="admin-status-value">{ar ? 'مفتاح خادمي مطلوب' : 'Server key required'}</span></div>
            <div className="admin-status-row"><span className="admin-status-name"><i className="admin-status-mark">◇</i>OpenRouter</span><span className="admin-status-value">{providerStatus ? (providerStatus.configuredKeyCount ? (ar ? 'مهيأ' : 'Configured') : (ar ? 'غير مهيأ' : 'Not configured')) : '—'}</span></div>
            <div className="provider-diagnostics">
              <div><span>{ar ? 'المفاتيح المهيأة' : 'Configured keys'}</span><b>{providerStatus?.configuredKeyCount ?? '—'} / 6</b></div>
              <div><span>{ar ? 'النموذج الحالي' : 'Current model'}</span><b>{providerStatus?.currentModel || 'openrouter/free'}</b></div>
              <div><span>{ar ? 'طلبات ناجحة (هذه النسخة)' : 'Successful requests (this instance)'}</span><b>{providerStatus?.successfulRequests ?? '—'}</b></div>
              <div><span>{ar ? 'طلبات فاشلة (هذه النسخة)' : 'Failed requests (this instance)'}</span><b>{providerStatus?.failedRequests ?? '—'}</b></div>
              <div><span>{ar ? 'آخر خطأ' : 'Last error'}</span><b>{providerStatus?.lastError ? `${providerStatus.lastError.code}${providerStatus.lastError.providerStatus ? ` · HTTP ${providerStatus.lastError.providerStatus}` : ''}` : (ar ? 'لا يوجد' : 'None')}</b></div>
              {providerStatus?.keys?.map((key) => <div key={key.slot}><span>{key.slot}</span><b>{key.status}{key.lastError?.code ? ` · ${key.lastError.code}` : ''}</b></div>)}
            </div>
            <small className="provider-metrics-note">{ar ? 'عدادات مؤقتة على نسخة الخادم الحالية، وليست إجمالي حساب OpenRouter.' : 'Volatile counters for this serverless instance, not account-wide totals.'}</small>
            <button className="outline full" type="button" disabled={providerTest.loading || !providerStatus?.configuredKeyCount} onClick={() => void runOpenRouterTest()}>{providerTest.loading ? (ar ? 'جارٍ فحص المفاتيح…' : 'Testing configured keys…') : (ar ? 'اختبار كل مفتاح على حدة' : 'Test each configured key')}</button>
            {providerTest.result && <p className={providerTest.result.ok ? 'provider-test-success' : 'exam-error'} role="status">{providerTest.result.message}</p>}
            {providerTest.result?.results?.map((item) => <p className={item.status === 'success' ? 'provider-test-success' : 'exam-error'} key={item.slot}>{item.slot}: {item.status}{item.code ? ` · ${item.code}` : ''}{item.reason ? ` · ${item.reason}` : ''}</p>)}
            <div className="admin-status-row"><span className="admin-status-name"><i className="admin-status-mark">↥</i>Google Drive</span><span className="admin-status-value">{ar ? 'إعداد الحساب والمجلد واختبار الرفع مطلوب' : 'Service account, folder, and upload test required'}</span></div>
          </section>
          <section className="admin-panel"><div className="admin-panel-head"><h3>{ar ? 'آخر النشاطات الأمنية' : 'Recent security activity'}</h3><small>{ar ? 'سجل الأحداث غير موصول' : 'Audit API not connected'}</small></div><div className="admin-empty"><div className="admin-empty-mark">⌁</div><b>{ar ? 'لا توجد بيانات أحداث لعرضها' : 'No event data to display'}</b><p>{ar ? 'لن نخترع سجلات. اربط واجهة الخادم والسجل الأمني لعرض الأحداث.' : 'No fabricated logs. Connect the backend audit service to show events.'}</p></div></section>
        </div>
        <h2 className="admin-section-title">{ar ? 'إدارة المنصة' : 'Platform management'}</h2>
        <section className="admin-actions">{actions.map(([symbol, title, note]) => <article className="admin-action-card" key={title}><span className="admin-action-icon">{symbol}</span><div><b>{title}</b><small>{note}</small><span className="coming-soon">{ar ? 'غير موصول بعد' : 'Not connected'}</span></div></article>)}</section>
      </div>
    </main>
  </div>;
}

function Stat({ value, label }) { return <div className="stat"><strong>{value}</strong><span>{label}</span></div>; }
function Quick({ icon, label }) { return <button className="quick"><b>{icon}</b><span>{label}</span></button>; }
export default App;
const OPENROUTER_MODELS = [
  { id: 'openrouter/free', label: 'OpenRouter Free' },
  { id: 'prime-intellect/intellect-4:free', label: 'INTELLECT-4 (Free)' },
  { id: 'z-ai/glm-5.3:free', label: 'GLM 5.3 (Free)' },
  { id: 'google/gemma-4-31b-it:free', label: 'Gemma 4 31B (Free)' },
];
