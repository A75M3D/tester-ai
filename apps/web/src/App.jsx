import { useEffect, useMemo, useState } from 'react';
import { isAdminUser, login, loginWithGoogle, logout, register, resetPassword } from './services/auth.service';
import { subscribeToAuth } from './services/auth.service';
import { getUserStatistics } from './services/users.service';
import { extractExamDocument, generateExamFromDocument } from './services/exam.service';

const copy = {
  ar: {
    brand: 'Tester Ai', tagline: 'أنشئ اختبارًا تلقائيًا من ملفاتك، واختبر نفسك وصحّح أخطاءك', welcome: 'اختبر معرفتك بثقة', welcomeSub: 'تعلّم بوضوح، وتقدّم بثبات', login: 'تسجيل الدخول', email: 'البريد الإلكتروني', password: 'كلمة المرور', enter: 'دخول', or: 'أو', google: 'باستخدام Google', create: 'إنشاء حساب جديد', forgot: 'نسيت كلمة المرور؟', home: 'الرئيسية', exams: 'اختباراتي', profile: 'الملف الشخصي', dashboard: 'مرحبًا بك في Tester AI', createExam: 'أنشئ اختباراتك من ملفاتك بسهولة', start: 'ابدأ الآن', stats: 'إحصائياتك', examsCount: 'اختباراتي', success: 'معدل النجاح', thisMonth: 'هذا الشهر', studyTime: 'وقت التعلم', quick: 'أدوات سريعة', settings: 'الإعدادات', api: 'مدير API', help: 'المساعدة', providerTitle: 'اختر مصدر الاختبار', providerSub: 'اختر المصدر المناسب لإنشاء اختبارك', gemini: 'Gemini API', default: 'الافتراضي', fastest: 'الأفضل والأسرع', openrouter: 'خيارات OpenRouter', save: 'حفظ الاختيار', upload: 'رفع ملفك', uploadSub: 'اسحب وأفلت ملفًا هنا أو اختر من جهازك', follow: 'متابعة', config: 'إعدادات الاختبار', configSub: 'خصص اختبارك حسب احتياجاتك', questions: 'عدد الأسئلة', difficulty: 'مستوى الصعوبة', easy: 'سهل', medium: 'متوسط', hard: 'صعب', types: 'أنواع الأسئلة', tf: 'صح أم خطأ', multi: 'اختيار من متعدد', direct: 'اختيار متعدد', advanced: 'خيارات متقدمة', generate: 'إنشاء الاختبار', running: 'الاختبار قيد التنفيذ', question: 'السؤال', next: 'التالي', previous: 'السابق', result: 'ممتاز!', resultSub: 'لقد أكملت الاختبار بنجاح', final: 'النتيجة النهائية', correct: 'الإجابات الصحيحة', wrong: 'الإجابات الخاطئة', time: 'الوقت المستغرق', download: 'تحميل النتيجة PDF', review: 'مراجعة الإجابات', backHome: 'العودة إلى الرئيسية', language: 'اللغة', auto: 'تلقائي', english: 'English', arabic: 'العربية', update: 'تحديث التطبيق'
  },
  en: {
    brand: 'Tester Ai', tagline: 'Create a test from your files, test yourself, and correct your mistakes', welcome: 'Test your knowledge with confidence', welcomeSub: 'Learn clearly, progress steadily', login: 'Sign in', email: 'Email address', password: 'Password', enter: 'Sign in', or: 'or', google: 'Continue with Google', create: 'Create a new account', forgot: 'Forgot password?', home: 'Home', exams: 'My exams', profile: 'Profile', dashboard: 'Welcome to Tester AI', createExam: 'Create tests from your files with ease', start: 'Get started', stats: 'Your statistics', examsCount: 'My tests', success: 'Success rate', thisMonth: 'This month', studyTime: 'Study time', quick: 'Quick tools', settings: 'Settings', api: 'Provider settings', help: 'Help', providerTitle: 'Choose a test source', providerSub: 'Choose the right source for your test', gemini: 'Gemini API', default: 'Default', fastest: 'Best and fastest', openrouter: 'OpenRouter options', save: 'Save selection', upload: 'Upload your file', uploadSub: 'Drag and drop a file here or choose from your device', follow: 'Continue', config: 'Test settings', configSub: 'Customize your test to fit your needs', questions: 'Number of questions', difficulty: 'Difficulty', easy: 'Easy', medium: 'Medium', hard: 'Hard', types: 'Question types', tf: 'True or false', multi: 'Multiple choice', direct: 'Multiple select', advanced: 'Advanced options', generate: 'Create test', running: 'Test in progress', question: 'Question', next: 'Next', previous: 'Previous', result: 'Excellent!', resultSub: 'You completed the test successfully', final: 'Final score', correct: 'Correct answers', wrong: 'Wrong answers', time: 'Time spent', download: 'Download result PDF', review: 'Review answers', backHome: 'Back to home', language: 'Language', auto: 'Automatic', english: 'English', arabic: 'العربية', update: 'Refresh app'
  }
};

function deviceLanguage() { return navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en'; }

async function refreshApplication() {
  localStorage.clear();
  sessionStorage.clear();
  if ('caches' in window) {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map((name) => caches.delete(name)));
  }
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  }
  window.location.reload();
}

function App() {
  const testMode = import.meta.env.VITE_TEST_MODE === 'true';
  const [mode, setMode] = useState(() => localStorage.getItem('tester-ai-language-mode') || 'auto');
  const language = mode === 'auto' ? deviceLanguage() : mode;
  const t = useMemo(() => copy[language], [language]);
  const [screen, setScreen] = useState(() => new URLSearchParams(window.location.search).get('admin') === '1' ? 'admin-login' : 'splash');
  const [authUser, setAuthUser] = useState(null);
  const [userStats, setUserStats] = useState(null);
  const [question, setQuestion] = useState(3);
  const [difficulty, setDifficulty] = useState('medium');
  const [documentFile, setDocumentFile] = useState(null);
  const [documentType, setDocumentType] = useState('pdf');
  const [documentText, setDocumentText] = useState('');
  const [examData, setExamData] = useState(null);
  const [processing, setProcessing] = useState('');
  const [processingError, setProcessingError] = useState('');

  useEffect(() => {
    if (!authUser?.uid) return;
    getUserStatistics(authUser.uid).then(setUserStats).catch(() => setUserStats(null));
  }, [authUser]);

  useEffect(() => {
    if (testMode) {
      setScreen('dashboard');
      return () => {};
    }
    const unsubscribe = subscribeToAuth((user) => {
      setAuthUser(user);
      // Only restore an already-authenticated session from the initial splash.
      // Login and signup screens must let their explicit flow finish first so
      // an unverified account cannot race past login()'s email check.
      if (user && screen === 'splash') setScreen('dashboard');
    });
    return unsubscribe;
  }, [testMode]);

  useEffect(() => {
    localStorage.setItem('tester-ai-language-mode', mode);
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    const timer = setTimeout(() => { if (!authUser && !testMode) setScreen('login'); }, 1400);
    return () => clearTimeout(timer);
  }, [mode, language, authUser, testMode]);

  const nav = (next) => setScreen(next);
  const icon = { home: '⌂', exams: '▤', profile: '●' };

  if (screen === 'splash') return <div className="splash"><div className="splash-content"><div className="brand-logo logo-xl">T</div><span className="splash-kicker">TESTER AI</span><h1>Tester <b>Ai</b></h1><p className="splash-tagline">{t.tagline}</p><p>{t.welcome}</p><div className="splash-loader"><span /></div><small>{language === 'ar' ? 'جارٍ تجهيز تجربتك' : 'Preparing your experience'}</small></div></div>;

  const Header = ({ title, back = true }) => <header className="screen-header">{back && <button className="back" onClick={() => nav('dashboard')}>‹</button>}<h2>{title}</h2><span className="header-spacer" /></header>;
  const BottomNav = () => <nav className="bottom-nav">{[['home', t.home, 'dashboard'], ['exams', t.exams, 'dashboard'], ['profile', t.profile, 'login']].map(([key, label, target]) => <button key={key} onClick={() => nav(target)} className={screen === target ? 'active' : ''}><span>{icon[key]}</span>{label}</button>)}</nav>;

  if (['login', 'signup', 'forgot', 'admin-login'].includes(screen)) return <AuthScreen mode={screen} t={t} language={language} onMode={nav} onSuccess={(user) => { setAuthUser(user); nav(screen === 'admin-login' ? 'admin-dashboard' : 'dashboard'); }} />;

  if (screen === 'admin-dashboard') return <AdminDashboard t={t} language={language} onLogout={async () => { await logout(); setAuthUser(null); nav('login'); }} />;

  if (screen === 'dashboard') return <div className="phone-page"><Header title={t.brand} back={false} /><div className="dashboard-actions"><button className="logout-link" onClick={async () => { if (!testMode) await logout(); setAuthUser(null); nav(testMode ? 'dashboard' : 'login'); }}>↪ {language === 'ar' ? 'خروج' : 'Logout'}</button><button className="logout-link" onClick={refreshApplication}>↻ {t.update}</button></div><section className="dash-hero"><div><p>{t.dashboard}</p><h1>{t.createExam}</h1><button className="yellow" onClick={() => nav('provider')}>{t.start} <span>→</span></button></div><div className="brand-logo logo-dashboard">T</div></section><h2 className="section-title">{t.stats}</h2><div className="stat-grid"><Stat value={userStats ? userStats.totalExamsCreated : '—'} label={t.examsCount} /><Stat value={userStats ? `${userStats.averageScore}%` : '—'} label={t.success} /><Stat value={userStats ? userStats.totalExamsCompleted : '—'} label={t.thisMonth} /><Stat value={userStats ? `${Math.round(userStats.totalStudyTimeSeconds / 3600)}h` : '—'} label={t.studyTime} /></div><h2 className="section-title">{t.quick}</h2><div className="quick-grid"><Quick icon="⚙" label={t.settings} /><Quick icon="☁" label={t.api} /><Quick icon="?" label={t.help} /></div><BottomNav /></div>;

  if (screen === 'provider') return <div className="phone-page"><Header title={t.providerTitle} /><p className="center-muted">{t.providerSub}</p><div className="provider-card selected"><span className="provider-icon">G</span><div><b>{t.gemini}</b><small>({t.default})<br />{t.fastest}</small></div><span className="check">✓</span></div><h3 className="subheading">{t.openrouter}</h3>{['Claude 3.7 Sonnet', 'GPT-4.1', 'DeepSeek R1', 'Mistral Large', 'Gemma 4'].map((name) => <div className="provider-row" key={name}><span className="provider-mini">◈</span><b>{name}</b><span className="radio" /></div>)}<div className="safe-note">🛡 {language === 'ar' ? 'يتم توزيع الطلبات تلقائيًا لضمان أفضل أداء للجميع' : 'Requests are distributed automatically for the best performance'}</div><button className="primary full bottom-action" onClick={() => nav('upload')}>{t.save} ✓</button></div>;

  if (screen === 'upload') return <div className="phone-page"><Header title={t.upload} /><p className="center-muted">{t.uploadSub}</p><div className="upload-box"><div className="upload-icon">↥</div><h2>{t.upload}</h2><p>{t.uploadSub}</p><div className="file-types"><span>PDF</span><span>DOCX</span><span>PPTX</span></div><input className="file-input" type="file" accept=".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; const type = file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : file.name.toLowerCase().endsWith('.docx') ? 'word' : file.name.toLowerCase().endsWith('.pptx') ? 'powerpoint' : null; if (!type) { setProcessingError(language === 'ar' ? 'يسمح فقط بملفات PDF وDOCX وPPTX.' : 'Only PDF, DOCX and PPTX files are supported.'); return; } setDocumentFile(file); setDocumentType(type); setProcessingError(''); setProcessing(language === 'ar' ? 'جارٍ استخراج النص...' : 'Extracting document text...'); try { const result = await extractExamDocument(file, type); setDocumentText(result.text); setProcessing(''); nav('config'); } catch (error) { setProcessing(''); setProcessingError(error instanceof Error ? error.message : 'Document extraction failed.'); } }} /></div>{processing && <p className="center-muted">{processing}</p>}{processingError && <p className="auth-error">{processingError}</p>}<button disabled={!documentText || Boolean(processing)} className="primary full bottom-action" onClick={() => nav('config')}>{t.follow} →</button></div>;

  if (screen === 'config') return <div className="phone-page"><Header title={t.config} /><p className="center-muted">{documentFile?.name || t.configSub}</p><label className="field-label">{t.questions}</label><div className="stepper"><button onClick={() => setQuestion(Math.max(5, question - 5))}>−</button><b>{question}</b><button onClick={() => setQuestion(Math.min(50, question + 5))}>+</button></div><label className="field-label">{t.difficulty}</label><div className="segmented">{[['easy', t.easy], ['medium', t.medium], ['hard', t.hard]].map(([key, label]) => <button className={difficulty === key ? 'selected' : ''} key={key} onClick={() => setDifficulty(key)}>{label}</button>)}</div><label className="field-label">{t.types}</label><label className="check-row"><input type="checkbox" defaultChecked /> {t.tf}</label><label className="check-row"><input type="checkbox" defaultChecked /> {t.multi}</label><label className="check-row"><input type="checkbox" defaultChecked /> {t.direct}</label><button className="advanced">⚙ &nbsp; {t.advanced}</button>{processingError && <p className="auth-error">{processingError}</p>}<button disabled={!documentText || Boolean(processing)} className="primary full bottom-action" onClick={async () => { setProcessing(language === 'ar' ? 'جارٍ إنشاء الاختبار...' : 'Generating exam...'); setProcessingError(''); try { const result = await generateExamFromDocument({ sourceText: documentText, questionCount: question, difficulty, sourceFileName: documentFile?.name }); setExamData(result); setProcessing(''); nav('exam'); } catch (error) { setProcessing(''); setProcessingError(error instanceof Error ? error.message : 'Exam generation failed.'); } }}>{processing || `${t.generate} ✨`}</button></div>;

  if (screen === 'exam') return <ExamScreen t={t} language={language} exam={examData} onFinish={() => nav('result')} />;

  return <div className="phone-page result-page"><div className="confetti">★</div><h1>{t.result}</h1><p>{t.resultSub}</p><div className="score-ring empty-score"><strong>—</strong><small>{language === 'ar' ? 'لا توجد نتيجة بعد' : 'No result yet'}</small></div><div className="result-grid"><Stat value="—" label={t.correct} /><Stat value="—" label={t.wrong} /><Stat value="—" label={t.time} /></div><button className="primary full">{t.download} ↓</button><button className="outline full">◉ &nbsp; {t.review}</button><button className="outline full" onClick={() => nav('dashboard')}>⌂ &nbsp; {t.backHome}</button></div>;
}

function AuthScreen({ mode, t, language, onMode, onSuccess }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const isAdmin = mode === 'admin-login';
  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true); setError(''); setNotice('');
    try {
      if (isForgot) {
        await resetPassword(email);
        setError(language === 'ar' ? 'تم إرسال رابط استعادة كلمة المرور إلى بريدك.' : 'Password reset link sent to your email.');
      } else if (isSignup) {
        await register(email, password, name);
        setNotice(language === 'ar' ? 'تم إنشاء بيانات المصادقة. افتح رسالة التأكيد في بريدك، ثم ارجع وسجّل الدخول.' : 'Your sign-up was created. Confirm your email, then return and sign in.');
        onMode('login');
      } else {
        const user = await login(email, password);
        if (isAdmin && !(await isAdminUser(user))) {
          await logout();
          throw new Error(language === 'ar' ? 'هذا الحساب لا يملك صلاحية دخول لوحة الإدارة.' : 'This account is not authorized to access the admin dashboard.');
        }
        onSuccess(user);
      }
    } catch (value) {
      setError(value instanceof Error && value.message === 'EMAIL_NOT_VERIFIED' ? (language === 'ar' ? 'أكد بريدك الإلكتروني أولًا من الرسالة المرسلة إليك، ثم حاول تسجيل الدخول.' : 'Confirm your email from the message we sent, then try signing in.') : value instanceof Error ? value.message : (language === 'ar' ? 'حدث خطأ. تحقق من البيانات وحاول مرة أخرى.' : 'Something went wrong. Check your details and try again.'));
    } finally { setLoading(false); }
  };

  const title = isAdmin ? (language === 'ar' ? 'دخول لوحة الإدارة' : 'Admin dashboard login') : isSignup ? t.create : isForgot ? t.forgot : t.login;
  const subtitle = isAdmin ? (language === 'ar' ? 'هذه الصفحة مخصصة للمشرفين المصرح لهم فقط.' : 'This area is restricted to authorized administrators.') : isSignup ? (language === 'ar' ? 'أنشئ حسابك وابدأ رحلتك التعليمية.' : 'Create your account and start learning.') : isForgot ? (language === 'ar' ? 'سنرسل رابطًا آمنًا إلى بريدك الإلكتروني.' : 'We will send a secure link to your email.') : t.welcomeSub;

  return <div className="phone-page auth-page"><div className={`auth-banner ${isAdmin ? 'admin-banner' : ''}`}><div className="brand-logo">T</div><h1>{isAdmin ? 'Tester <b>Admin</b>' : <>Tester <b>Ai</b></>}</h1>{!isAdmin && <strong className="auth-tagline">{t.tagline}</strong>}<p>{subtitle}</p></div><h2>{title}</h2>{notice && <p className="auth-notice">{notice}</p>}<p className="muted">{isAdmin ? (language === 'ar' ? 'استخدم حساب Firebase المصرح له' : 'Use an authorized Firebase account') : ''}</p><form onSubmit={submit} className="auth-form">{isSignup && <input required minLength="2" value={name} onChange={(event) => setName(event.target.value)} placeholder={language === 'ar' ? 'الاسم الكامل' : 'Full name'} />}{!isAdmin || isAdmin ? <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={isAdmin ? (language === 'ar' ? 'البريد الإلكتروني للمشرف' : 'Admin email') : t.email} /> : null}{!isForgot && <div className="password-field"><input required minLength="6" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isAdmin ? (language === 'ar' ? 'كلمة مرور المشرف' : 'Admin password') : t.password} /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? '◉' : '○'}</button></div>}{error && <p className="auth-error">{error}</p>}<button disabled={loading} className="primary full">{loading ? '…' : isForgot ? (language === 'ar' ? 'إرسال الرابط' : 'Send reset link') : isAdmin ? (language === 'ar' ? 'دخول المشرف' : 'Admin sign in') : isSignup ? t.create : t.enter} <span>→</span></button></form>{!isAdmin && !isForgot && <><div className="or"><span />{t.or}<span /></div><button className="outline full" onClick={async () => { setError(''); try { const user = await loginWithGoogle(); onSuccess(user); } catch (value) { setError(value instanceof Error ? value.message : 'Google sign-in failed'); } }}>◉ &nbsp; {t.google}</button></>}{!isAdmin && <button className="link-button" onClick={() => onMode(isForgot ? 'login' : isSignup ? 'login' : 'signup')}>{isForgot ? t.login : isSignup ? t.login : t.create}</button>}{!isAdmin && !isSignup && <button className="link-button" onClick={() => onMode('forgot')}>{t.forgot}</button>}{isAdmin && <button className="link-button" onClick={() => { window.history.replaceState({}, '', window.location.pathname); onMode('login'); }}>{language === 'ar' ? 'العودة لتسجيل المستخدم' : 'Back to user login'}</button>}</div>;
}

function AdminDashboard({ t, language, onLogout }) { return <div className="phone-page admin-page"><header className="screen-header"><span className="admin-shield">♙</span><h2>{language === 'ar' ? 'لوحة الإدارة' : 'Admin dashboard'}</h2><button className="logout-link" onClick={onLogout}>↪ {language === 'ar' ? 'خروج' : 'Logout'}</button></header><div className="admin-hero"><span>SECURE ADMIN</span><h1>{language === 'ar' ? 'مرحبًا بك في مركز التحكم' : 'Welcome to the control center'}</h1><p>{language === 'ar' ? 'هذه المساحة متاحة للحسابات المصرح لها فقط.' : 'This area is available only to authorized accounts.'}</p></div><div className="stat-grid"><Stat value="—" label={language === 'ar' ? 'المستخدمون' : 'Users'} /><Stat value="—" label={language === 'ar' ? 'الاختبارات' : 'Exams'} /><Stat value="—" label={language === 'ar' ? 'طلبات الخدمة' : 'Service requests'} /><Stat value="—" label={language === 'ar' ? 'حالة النظام' : 'System health'} /></div><h2 className="section-title">{language === 'ar' ? 'إدارة المنصة' : 'Platform management'}</h2><div className="admin-actions"><button>{t.api}<small>{language === 'ar' ? 'النماذج والمزودون' : 'Models and providers'}</small></button><button>{language === 'ar' ? 'المستخدمون' : 'Users'}<small>{language === 'ar' ? 'الحسابات والصلاحيات' : 'Accounts and roles'}</small></button><button>{language === 'ar' ? 'السجلات الأمنية' : 'Security logs'}<small>{language === 'ar' ? 'مراجعة النشاط' : 'Review activity'}</small></button></div></div>; }

function ExamScreen({ t, language, exam, onFinish }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  if (!exam?.questions?.length) return <div className="phone-page"><HeaderFallback title={t.running} /><p className="auth-error">{language === 'ar' ? 'لا توجد أسئلة صالحة لعرضها.' : 'No valid questions are available.'}</p></div>;
  const current = exam.questions[index];
  const selected = answers[index] || [];
  const choose = (optionIndex) => setAnswers((previous) => ({ ...previous, [index]: current.type === 'multiple' ? (selected.includes(optionIndex) ? selected.filter((value) => value !== optionIndex) : [...selected, optionIndex]) : [optionIndex] }));
  return <div className="phone-page"><HeaderFallback title={t.running} /><div className="exam-progress"><span style={{ width: `${((index + 1) / exam.questions.length) * 100}%` }} /></div><p className="question-count">{t.question} {index + 1} {language === 'ar' ? 'من' : 'of'} {exam.questions.length}</p><div className="question-card"><h2>{current.text}</h2>{current.options.map((answer, optionIndex) => <button className={`exam-answer ${selected.includes(optionIndex) ? 'selected' : ''}`} onClick={() => choose(optionIndex)} key={`${index}-${optionIndex}`}><span>{selected.includes(optionIndex) ? '✓' : '○'}</span>{answer}</button>)}{current.source && <small className="center-muted">{current.source}</small>}</div><div className="exam-actions">{index > 0 && <button className="outline" onClick={() => setIndex(index - 1)}>← {t.previous}</button>}<button className="primary" disabled={!selected.length} onClick={() => index + 1 === exam.questions.length ? onFinish() : setIndex(index + 1)}>{index + 1 === exam.questions.length ? (language === 'ar' ? 'إنهاء' : 'Finish') : `${t.next} →`}</button></div></div>;
}

function HeaderFallback({ title }) { return <header className="screen-header"><h2>{title}</h2><span className="header-spacer" /></header>; }
function Stat({ value, label }) { return <div className="stat"><strong>{value}</strong><span>{label}</span></div>; }
function Quick({ icon, label }) { return <button className="quick"><b>{icon}</b><span>{label}</span></button>; }
export default App;
