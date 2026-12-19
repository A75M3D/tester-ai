# Tester AI Web

واجهة React + Vite مستوحاة من تصميم التطبيق المرفق، وتحتوي على تدفق أولي للشاشات الأساسية: الترحيب، تسجيل الدخول، لوحة التحكم، مزود الذكاء الاصطناعي، رفع الملفات، إعداد الاختبار، الاختبار، والنتائج.

## تشغيل محلي

```bash
pnpm install
pnpm --filter @tester-ai/web dev
```

## النشر

يستخدم Vite المسار `/tester-ai/` حتى تعمل الأصول داخل GitHub Pages. ملف GitHub Actions في `.github/workflows/deploy-pages.yml` يبني التطبيق وينشره تلقائيًا عند الدفع إلى `main`.
