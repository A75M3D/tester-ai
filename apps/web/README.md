# Tester AI Web

واجهة React + Vite أولية ومتجاوبة، تدعم اتجاه RTL للعربية والتبديل إلى LTR للإنجليزية.

## تشغيل محلي

من جذر المستودع:

```bash
pnpm install
pnpm --filter @tester-ai/web dev
```

لإنشاء نسخة الإنتاج:

```bash
pnpm --filter @tester-ai/web build
```

الواجهة الحالية هي نقطة بداية مرئية فقط؛ ربط المصادقة ورفع المستندات وتوليد الاختبارات سيتم عبر `apps/api` في مراحل لاحقة.
