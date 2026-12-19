import { useState } from 'react';

const features = [
  ['01', 'ارفع مستنداتك', 'PDF وWord وPowerPoint في مكان واحد.'],
  ['02', 'اضبط الاختبار', 'اختر عدد الأسئلة ومستوى الصعوبة ونوعها.'],
  ['03', 'راجع نتائجك', 'اختبر معرفتك واحصل على تحليل واضح وفوري.'],
];

function App() {
  const [language, setLanguage] = useState('ar');

  return (
    <main className="app-shell" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <nav className="topbar">
        <a className="brand" href="#top" aria-label="Tester AI home">
          <span className="brand-mark">T</span>
          <span>Tester <strong>AI</strong></span>
        </a>
        <div className="nav-actions">
          <button className="language-button" onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}>
            {language === 'ar' ? 'English' : 'العربية'}
          </button>
          <button className="login-button">تسجيل الدخول</button>
        </div>
      </nav>

      <section className="hero" id="top">
        <div className="hero-copy">
          <span className="eyebrow">منصة الاختبارات الذكية</span>
          <h1>حوّل مادتك الدراسية إلى <span>اختبار ذكي</span></h1>
          <p>
            ارفع مستنداتك، اضبط تفضيلاتك، ودع Tester AI ينشئ لك اختبارًا تفاعليًا يساعدك على التعلم بشكل أفضل.
          </p>
          <div className="hero-actions">
            <button className="primary-button">ابدأ إنشاء اختبار</button>
            <button className="secondary-button">استكشف المزايا <span>←</span></button>
          </div>
          <div className="trust-line"><span className="status-dot" /> مجاني للبدء · مصمم للعربية أولًا</div>
        </div>
        <div className="hero-card" aria-label="Exam preview">
          <div className="card-glow" />
          <div className="preview-header"><span>اختبار الأحياء</span><span className="progress">3 / 10</span></div>
          <div className="progress-bar"><span /></div>
          <p className="question-label">السؤال الثالث</p>
          <h2>ما الوحدة الأساسية في بناء الكائنات الحية؟</h2>
          <div className="answers">
            <div className="answer selected"><span>A</span> الخلية <b>✓</b></div>
            <div className="answer"><span>B</span> النسيج</div>
            <div className="answer"><span>C</span> العضو</div>
          </div>
          <button className="next-button">السؤال التالي <span>←</span></button>
        </div>
      </section>

      <section className="feature-section">
        <div className="section-heading"><span className="eyebrow">بسيط وسريع وفعال</span><h2>كل ما تحتاجه لتتعلم بذكاء</h2></div>
        <div className="feature-grid">
          {features.map(([number, title, description]) => (
            <article className="feature-card" key={number}>
              <span className="feature-number">{number}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer>© 2026 Tester AI · تعلم أكثر، اختبر بذكاء</footer>
    </main>
  );
}

export default App;
