# إعداد Vercel ورفع Google Drive

واجهة الويب تُبنى من `apps/web`، أما مسارات `/api/*` فتعمل كـVercel Functions. يرفع المتصفح الملف مباشرة إلى جلسة Google Drive resumable مؤقتة؛ لا يمر محتوى الملف عبر جسم طلب Vercel، ثم يتحقق الخادم من الملكية والحجم والنوع وتوقيع الملف قبل تسجيل بياناته الوصفية في Firestore.

## ربط المستودع بـVercel

1. استورد مستودع `A75M3D/tester-ai` إلى مشروع Vercel.
2. اترك مجلد المشروع الجذر عند جذر المستودع. يستخدم المشروع إعدادات البناء في `vercel.json`.
3. أضف متغيرات البيئة الواردة أدناه في بيئات Development وPreview وProduction التي ستستخدمها.
4. أضف نطاقات الواجهة البديلة مفصولة بفواصل إلى `APP_ALLOWED_ORIGINS`، مثل نطاق Preview معتمد. لا تضف نطاقًا عامًا أو `*`.
5. نفّذ Deploy. يجب أن تخدم Vercel الواجهة ومسارات `/api/*` من النطاق نفسه.

GitHub Pages في سير العمل الحالي ينشر ملفات الواجهة الثابتة فقط. لا يشغّل ملفات `api/`، ولذلك لا يكون نشر Pages بديلًا عن نشر Vercel لهذه الوظائف. يمكن إبقاء Pages لأغراض المعاينة، لكن عمليات إنشاء الجلسات والتحقق لن تعمل هناك ما لم يُضف لها خادم API.

## متغيرات Vercel الخادمية

استخدم قيمًا خادمية فقط، ولا تبدأ أسماءها بـ`VITE_`:

| المتغير | الغرض |
| --- | --- |
| `FIREBASE_PROJECT_ID` | معرّف مشروع Firebase نفسه الذي تستخدمه واجهة الويب |
| `FIREBASE_CLIENT_EMAIL` | بريد حساب خدمة Firebase Admin |
| `FIREBASE_PRIVATE_KEY` | المفتاح الخاص لحساب خدمة Firebase Admin |
| `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY` | أسماء بديلة مدعومة للتوافق؛ عند ضبط الاسمَين القديم والجديد تكون الأولوية للقيمة غير الفارغة ذات بادئة `FIREBASE_ADMIN_` |
| `ADMIN_EMAIL` | البريد المسموح له بإدارة المنصة؛ يطابق القيمة في القواعد الحالية |
| `APP_ALLOWED_ORIGINS` | نطاقات واجهة إضافية موثوقة، مفصولة بفواصل؛ يمكن تركه فارغًا عند استخدام نطاق Vercel نفسه فقط |
| `GEMINI_API_KEYS` | مفاتيح Gemini الخادمية الاحتياطية، مفصولة بفواصل أو أسطر جديدة؛ تُجرّب بالتتابع. استخدم مفاتيح من مشاريع Google Cloud مستقلة لتكون الحصص مستقلة فعلًا. |
| `GEMINI_API_KEY_1` … `GEMINI_API_KEY_10` | بديل لإضافة المفاتيح واحدًا لكل متغير؛ تُقرأ بترتيب الرقم. |
| `GEMINI_API_KEY` | اسم المفتاح القديم، مدعوم كتوافق خلفي إذا لم يكن مكررًا في القائمة. |
| `GEMINI_MODEL` | نموذج Gemini المسموح به، والقيمة الافتراضية `gemini-2.5-flash` |
| `OPENROUTER_API_KEY` | مفتاح OpenRouter الخادمي |
| `GOOGLE_CLIENT_ID` | OAuth 2.0 Client ID لتطبيق Web من Google Cloud |
| `GOOGLE_CLIENT_SECRET` | OAuth 2.0 Client Secret؛ يُستخدم أيضًا لتشفير refresh tokens على الخادم |

أضف متغيرات `VITE_FIREBASE_*` و`VITE_SENTRY_DSN` إلى إعدادات البناء فقط عند إعداد واجهة الويب. هذه القيم لا تمنح صلاحيات الخادم. لا تضع مفاتيح Gemini أو OpenRouter أو مفاتيح حسابات الخدمة في متغير `VITE_*` أو في Git.

إذا نسخت مفتاح PEM إلى Vercel، الصقه كسطر متعدد الأسطر أو استبدل فواصل الأسطر بـ`\n`. لا تضع علامات اقتباس إضافية حول القيمة. لا تُرسل ملف مفتاح الخدمة إلى GitHub ولا إلى المتصفح.

عند إنشاء مفاتيح Gemini الاحتياطية، أنشئها من مشاريع Google Cloud مستقلة إذا كان الهدف توزيع حدود الحصة. أضف `GEMINI_API_KEYS` أو متغيرات `GEMINI_API_KEY_1` إلى `GEMINI_API_KEY_10` في Vercel لكل بيئة (Production/Preview/Development) ثم أعد النشر. عند 429 أو 401/403 ينتقل الخادم للمفتاح التالي؛ وعند أخطاء الشبكة أو 5xx يعيد المحاولة تلقائيًا ضمن مهلة الدالة. لا يسجل الخادم نص الملف أو قيمة أي مفتاح؛ تظهر سجلات المحاولات حالة المزود ورمز الخطأ فقط. انتهاء جميع الحصص لا يمكن تجاوزه آليًا، ويستلزم إضافة مفاتيح بحصص فعلية أو انتظار تجددها.

## إعداد Google Drive عبر OAuth 2.0

1. فعّل Google Drive API وأنشئ OAuth Client من نوع Web application في Google Cloud.
2. أضف redirect URI إلى `https://YOUR_DOMAIN/api/google-drive-oauth-callback` (ولكل Preview معتمد عند الحاجة).
3. خزّن `GOOGLE_CLIENT_ID` و`GOOGLE_CLIENT_SECRET` في Vercel فقط، ولا تستخدم Service Account لهذا التدفق.
4. بعد تسجيل الدخول، يضغط الطالب «ربط Google Drive» ويوافق على صلاحية `drive.file`.
5. يُحفظ refresh token مشفّرًا في `users/{uid}/integrations/google_drive`، وتستخدم كل عملية رفع توكن الطالب نفسه فقط. لا يطلب النظام مجلدًا مركزيًا؛ تُنشأ الملفات في Drive الشخصي للمستخدم.
6. بعد ربط Drive، اختبر ملفًا غير سري بصيغة PDF أو DOCX أو PPTX؛ هذه هي الصيغ المدعومة حاليًا.

الحد الحالي 25 MiB لكل ملف، وبحد أقصى 10 جلسات رفع في الساعة و20 طلب تحقق في الساعة لكل مستخدم. يتحقق الخادم من امتداد الملف ونوعه وحجمه، ثم يفحص توقيع المحتوى بعد اكتمال الرفع. رابط الجلسة المؤقت يعمل كصلاحية رفع؛ لا تسجله في السجلات ولا تشاركه.

## Firebase Authentication وFirestore

في Firebase Console، فعّل Email/Password في Authentication، وتأكد من أن المشروع لم يتجاوز حصة البريد، وأضف نطاق Vercel الإنتاجي ونطاقات Preview التي ستستخدمها إلى Authentication → Settings → Authorized domains. راجع قالب رسالة تأكيد البريد، ومجلد Spam، وحدود الإرسال. نجاح طلب `sendEmailVerification` يعني أن Firebase قبل الطلب، وليس إثباتًا لوصوله إلى صندوق البريد؛ يتطلب إثبات التسليم فحص إعدادات المشروع وصندوق البريد الفعلي.

يحتاج الخادم إلى حساب خدمة Firebase Admin بصلاحية على المشروع نفسه الذي يحتوي Auth وFirestore. انشر قواعد `firestore.rules` و`storage.rules` بعد مراجعتها على المشروع الصحيح. ملف `.firebaserc.example` هو مثال وليس اختيارًا تلقائيًا لمشروع النشر. تتحقق نقاط API من Firebase ID token وتطلب `email_verified: true`. تُحفظ جلسات Drive ومحددات المعدل ومفاتيح الإجابات في مجموعات مقفلة أمام عميل Firebase. بيانات الملف التي تُسجّل بعد الرفع لا تتضمن رابطًا عامًا للتنزيل.

## التحقق وحدود ما اختُبر

أوامر الفحص المحلية:

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm --filter @tester-ai/web build
```

اختبارات `pnpm test` تتحقق من بيانات الملفات، وبنية Office ZIP، وقواعد CORS البرمجية، لكنها لا تشغل محاكي Firebase أو Google Drive حقيقيًا. بعد الرفع والتحقق، تستخرج الواجهة النص محليًا من PDF وDOCX وPPTX بحد أقصى 180,000 حرف، ثم ترسل النص إلى Vercel Function الموثقة لإنشاء الأسئلة. يُحفظ مفتاح الإجابة منفصلًا في Firestore ولا يعود إلى المتصفح قبل التقديم؛ التصحيح وإعادة المحاولة يجريان على الخادم.

بناء الواجهة لا يثبت صلاحية مفاتيح الخدمات أو إعداد صلاحيات المجلد. يجب تنفيذ اختبار رفع حي بعد ضبط متغيرات Vercel، ثم فحص سجل Function وملف Drive الناتج وقواعد Firestore المنشورة. إذا منع إعداد Google أو سياسة المتصفح طلب CORS للرفع المباشر، فلن ينجح الرفع من المتصفح؛ لا تمرر الملف عبر Vercel كحل بديل، لأن حد جسم الطلب الافتراضي لـFunction أصغر من حد الملف المسموح هنا.

## مراجع المنصة

- [Google Drive API: Upload file data](https://developers.google.com/drive/api/guides/manage-uploads) — توثيق الرفع resumable وتسلسل `POST` ثم `PUT`.
- [Vercel Functions Limits](https://vercel.com/docs/functions/limitations) — أحجام أجسام طلبات الدوال وحدود التشغيل.
