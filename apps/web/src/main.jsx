import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Sentry } from './monitoring.js';
import App from './App.jsx';
import { startAuthBootstrap } from './auth-bootstrap.js';
import './styles.css';
import './modern-overrides.css';
import './rebuild.css';

startAuthBootstrap();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<main role="alert" className="phone-page"><h1>تعذّر تحميل التطبيق</h1><p>أعد تحميل الصفحة. لم نعرض بيانات تقنية حساسة.</p><button className="primary" onClick={() => window.location.reload()}>إعادة المحاولة</button></main>}>
      <App />
    </Sentry.ErrorBoundary>
  </StrictMode>,
);
