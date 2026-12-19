import { useEffect, useMemo, useState } from 'react';

const translations = {
  ar: {
    languageName: 'العربية',
    languageMode: 'اللغة',
    auto: 'تلقائي',
    switchLanguage: 'English',
    login: 'تسجيل الدخول',
    eyebrow: 'منصة الاختبارات الذكية',
    titleBefore: 'حوّل مادتك الدراسية إلى',
    titleHighlight: 'اختبار ذكي',
    description: 'ارفع مستنداتك، اضبط تفضيلاتك، ودع Tester AI ينشئ لك اختبارًا تفاعليًا يساعدك على التعلم بشكل أفضل.',
    start: 'ابدأ إنشاء اختبار',
    explore: 'استكشف المزايا',
    free: 'مجاني للبدء · مصمم للعربية أولًا',
    exam: 'اختبار الأحياء',
    question: 'السؤال الثالث',
    questionText: 'ما الوحدة الأساسية في بناء الكائنات الحية؟',
    cell: 'الخلية',
    tissue: 'النسيج',
    organ: 'العضو',
    next: 'السؤال التالي',
    sectionEyebrow: 'بسيط وسريع وفعال',
    sectionTitle: 'كل ما تحتاجه لتتعلم بذكاء',
    features: [
      ['01', 'ارفع مستنداتك', 'PDF وWord وPowerPoint في مكان واحد.'],
      ['02', 'اضبط الاختبار', 'اختر عدد الأسئلة ومستوى الصعوبة ونوعها.'],
      ['03', 'راجع نتائجك', 'اختبر معرفتك واحصل على تحليل واضح وفوري.'],
    ],
    footer: 'تعلم أكثر، اختبر بذكاء',
  },
  en: {
    languageName: 'English',
    languageMode: 'Language',
    auto: 'Automatic',
    switchLanguage: 'العربية',
    login: 'Sign in',
    eyebrow: 'Smart assessment platform',
    titleBefore: 'Turn your study material into a',
    titleHighlight: 'smart test',
    description: 'Upload your documents, set your preferences, and let Tester AI create an interactive test that helps you learn better.',
    start: 'Create a test',
    explore: 'Explore features',
    free: 'Free to start · Built for Arabic and English',
    exam: 'Biology test',
    question: 'Question three',
    questionText: 'What is the basic unit of living organisms?',
    cell: 'The cell',
    tissue: 'Tissue',
    organ: 'Organ',
    next: 'Next question',
    sectionEyebrow: 'Simple, fast, and effective',
    sectionTitle: 'Everything you need to learn smarter',
    features: [
      ['01', 'Upload your documents', 'PDF, Word, and PowerPoint in one place.'],
      ['02', 'Configure your test', 'Choose the number, difficulty, and question type.'],
      ['03', 'Review your results', 'Test your knowledge and get clear instant analysis.'],
    ],
    footer: 'Learn more, test smarter',
  },
};

function getDeviceLanguage() {
  return navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

function getInitialLanguageMode() {
  const saved = window.localStorage.getItem('tester-ai-language-mode');
  return saved === 'ar' || saved === 'en' || saved === 'auto' ? saved : 'auto';
}

function App() {
  const [languageMode, setLanguageMode] = useState(getInitialLanguageMode);
  const deviceLanguage = useMemo(getDeviceLanguage, []);
  const language = languageMode === 'auto' ? deviceLanguage : languageMode;
  const t = translations[language];

  useEffect(() => {
    window.localStorage.setItem('tester-ai-language-mode', languageMode);
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language, languageMode]);

  const changeLanguageMode = (mode) => setLanguageMode(mode);

  return (
    <main className="app-shell" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <nav className="topbar">
        <a className="brand" href="#top" aria-label="Tester AI home">
          <span className="brand-mark">T</span>
          <span>Tester <strong>AI</strong></span>
        </a>
        <div className="nav-actions">
          <label className="language-picker">
            <span>{t.languageMode}</span>
            <select value={languageMode} onChange={(event) => changeLanguageMode(event.target.value)} aria-label={t.languageMode}>
              <option value="auto">{t.auto}</option>
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </label>
          <button className="login-button">{t.login}</button>
        </div>
      </nav>

      <section className="hero" id="top">
        <div className="hero-copy">
          <span className="eyebrow">{t.eyebrow}</span>
          <h1>{t.titleBefore} <span>{t.titleHighlight}</span></h1>
          <p>{t.description}</p>
          <div className="hero-actions">
            <button className="primary-button">{t.start}</button>
            <button className="secondary-button">{t.explore} <span>{language === 'ar' ? '←' : '→'}</span></button>
          </div>
          <div className="trust-line"><span className="status-dot" /> {t.free}</div>
        </div>
        <div className="hero-card" aria-label="Exam preview">
          <div className="card-glow" />
          <div className="preview-header"><span>{t.exam}</span><span className="progress">3 / 10</span></div>
          <div className="progress-bar"><span /></div>
          <p className="question-label">{t.question}</p>
          <h2>{t.questionText}</h2>
          <div className="answers">
            <div className="answer selected"><span>A</span> {t.cell} <b>✓</b></div>
            <div className="answer"><span>B</span> {t.tissue}</div>
            <div className="answer"><span>C</span> {t.organ}</div>
          </div>
          <button className="next-button">{t.next} <span>{language === 'ar' ? '←' : '→'}</span></button>
        </div>
      </section>

      <section className="feature-section">
        <div className="section-heading"><span className="eyebrow">{t.sectionEyebrow}</span><h2>{t.sectionTitle}</h2></div>
        <div className="feature-grid">
          {t.features.map(([number, title, description]) => (
            <article className="feature-card" key={number}>
              <span className="feature-number">{number}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer>© 2026 Tester AI · {t.footer}</footer>
    </main>
  );
}

export default App;
