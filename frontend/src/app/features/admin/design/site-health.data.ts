/**
 * The site's measured health, shown to the owner on /admin/design/report. Only measured numbers go here, with
 * where and how they were measured; update this file with each round of work.
 *
 * How the numbers were taken (2026-12-01):
 * - Lighthouse 12 on the live front page (https://dotnetfullstackroadmap.runasp.net/), mobile (simulated slow 4G,
 *   4x CPU) and desktop presets, median of 3 runs where a range is given.
 * - Layout shift, long tasks and unused CSS: Playwright on a local production build with the local API and 120 ms
 *   added per API request, at 390 and 1440 px, Arabic and English, light and dark.
 * - Accessibility: axe-core 4 on the same 24 page views (front page, dashboard, lesson page).
 * - Cache headers: curl against the live site.
 */

export const MEASURED_ON = '2026-12-01';

export interface Metric { en: string; ar: string; before: string; after: string }
export interface Finding {
  id: string;
  area: 'performance' | 'accessibility' | 'seo' | 'design' | 'ux' | 'hosting';
  severity: 'high' | 'medium' | 'low' | 'none';
  status: 'fixed' | 'open' | 'approval' | 'ok';
  where: string;
  en: { title: string; impact: string; fix: string };
  ar: { title: string; impact: string; fix: string };
}

// Lighthouse "before": single runs earlier the same day; "after": median of 3 runs after the fixes went live.
export const METRICS: Metric[] = [
  { en: 'Lighthouse performance, phone (live front page)', ar: 'أداء Lighthouse على الهاتف، الصفحة الرئيسية المنشورة', before: '32–33', after: '38' },
  { en: 'Lighthouse layout shift, phone', ar: 'تحرك الصفحة في Lighthouse على الهاتف', before: '0.078', after: '0' },
  { en: 'Lighthouse blocking time, phone', ar: 'وقت الحجب في Lighthouse على الهاتف', before: '1.51–1.77 s', after: '1.28 s' },
  { en: 'Lighthouse largest paint, phone', ar: 'ظهور أكبر عنصر في Lighthouse على الهاتف', before: '6.4–6.9 s', after: '6.4 s' },
  { en: 'Lighthouse performance, desktop', ar: 'أداء Lighthouse على الحاسوب', before: '88', after: '87' },
  { en: 'Lighthouse layout shift, desktop', ar: 'تحرك الصفحة في Lighthouse على الحاسوب', before: '0.048', after: '0' },
  { en: 'Layout shift, front page on a phone', ar: 'تحرك الصفحة أثناء التحميل، الصفحة الرئيسية على الهاتف', before: '0.076', after: '0' },
  { en: 'Layout shift, dashboard on a phone', ar: 'تحرك الصفحة أثناء التحميل، لوحة المتعلم على الهاتف', before: '0.096', after: '0.022' },
  { en: 'Browser cache of compressed scripts and styles', ar: 'مدة حفظ الملفات المضغوطة في المتصفح', before: '1 h', after: '1 year' },
  { en: 'Browser cache of fonts', ar: 'مدة حفظ الخطوط في المتصفح', before: '—', after: '1 year' },
  { en: 'First download (compressed)', ar: 'حجم التحميل الأول مضغوطًا', before: '179.8 KB', after: '182.5 KB' },
  { en: 'Largest layout shift with concept A published (4 views)', ar: 'أكبر تحرك للصفحة مع نشر الاتجاه أ في 4 عروض', before: '—', after: '0.003' },
  { en: 'Largest layout shift with concept B published (4 views)', ar: 'أكبر تحرك للصفحة مع نشر الاتجاه ب في 4 عروض', before: '—', after: '0.018' },
  { en: 'Largest layout shift with concept C published (4 views)', ar: 'أكبر تحرك للصفحة مع نشر الاتجاه ج في 4 عروض', before: '—', after: '0.017' },
  { en: 'Extra stylesheet of a published concept (compressed)', ar: 'ملف التنسيق الإضافي للتصميم المنشور مضغوطًا', before: '—', after: '2.9 KB' },
  { en: 'Accessibility problems found by axe (24 page views)', ar: 'مشاكل سهولة الوصول التي وجدها axe في 24 عرضًا', before: '0', after: '0' },
];

export const FINDINGS: Finding[] = [
  {
    id: 'cold-start', area: 'hosting', severity: 'high', status: 'approval', where: 'MonsterASP hosting plan',
    en: {
      title: 'The first visit after a quiet period waits for the server to start',
      impact: 'One Lighthouse run waited 16.6 s for the page itself; the same page answers in about 0.1 s once the server is awake. Anyone who arrives first after a quiet period sees a blank screen.',
      fix: 'Keep the site awake: an "always on" option in the hosting plan, or an outside check that opens the site every few minutes. Both are settings outside the code and may cost money, so they need your decision.',
    },
    ar: {
      title: 'أول زيارة بعد فترة هدوء تنتظر تشغيل الخادم',
      impact: 'انتظر أحد قياسات Lighthouse لمدة 16.6 ثانية للصفحة نفسها، بينما تستجيب نفس الصفحة في حوالي 0.1 ثانية عندما يكون الخادم يعمل. أول زائر بعد فترة هدوء يرى شاشة فارغة.',
      fix: 'إبقاء الموقع يعمل دائمًا: خيار التشغيل الدائم في خطة الاستضافة، أو خدمة خارجية تفتح الموقع كل بضع دقائق. الاثنان إعدادات خارج الكود وقد تكون لهما تكلفة، فيحتاجان قرارك.',
    },
  },
  {
    id: 'deploy-lock', area: 'hosting', severity: 'high', status: 'approval', where: 'deploy/publish.ps1 (Web Deploy)',
    en: {
      title: 'A deploy can stop halfway and take the site down',
      impact: 'On 2026-12-01 the host kept DevPath.Api.dll locked; Web Deploy had already removed the old page files, so the site answered 503 until the deploy was run again: about 11 minutes, 15:57 to 16:08 UTC.',
      fix: 'Take the app offline during the copy (Web Deploy AppOffline rule) so the file is released. It changes the deploy script, so it needs your decision.',
    },
    ar: {
      title: 'النشر قد يتوقف في المنتصف ويوقف الموقع',
      impact: 'في 2026-12-01 أبقت الاستضافة ملف DevPath.Api.dll مقفولًا، وكانت أداة النشر قد حذفت ملفات الصفحات القديمة، فرد الموقع بالرمز 503 حتى أُعيد تشغيل النشر، لمدة 11 دقيقة تقريبًا من 15:57 إلى 16:08 بتوقيت UTC.',
      fix: 'إيقاف التطبيق مؤقتًا أثناء النسخ بقاعدة AppOffline في أداة النشر حتى يتحرر الملف. هذا يغيّر سكربت النشر، فيحتاج قرارك.',
    },
  },
  {
    id: 'mobile-script', area: 'performance', severity: 'high', status: 'open', where: 'frontend/src/app/core/i18n (ar.ts, en.ts)',
    en: {
      title: 'Phones spend long on scripts before the page responds',
      impact: 'Lighthouse mobile after the fixes: performance 38, blocking time 1.3 s, largest paint 6.4 s. Both languages (253 KB before compression) are in the first download although a visitor uses one.',
      fix: 'Load only the visitor’s language. It adds one request before the first paint, so it must be measured on the host before it is kept.',
    },
    ar: {
      title: 'الهاتف يقضي وقتًا طويلًا في السكربتات قبل أن تستجيب الصفحة',
      impact: 'نتيجة Lighthouse على الهاتف بعد الإصلاحات: الأداء 38، ووقت الحجب 1.3 ثانية، وأكبر عنصر يظهر بعد 6.4 ثانية. اللغتان معًا، بحجم 253 كيلوبايت قبل الضغط، في التحميل الأول مع أن الزائر يستخدم لغة واحدة.',
      fix: 'تحميل لغة الزائر فقط. هذا يضيف طلبًا واحدًا قبل أول عرض، فيجب قياسه على الاستضافة قبل اعتماده.',
    },
  },
  {
    id: 'unused-css', area: 'performance', severity: 'medium', status: 'open', where: 'frontend/src/styles.css, frontend/src/skins.css',
    en: {
      title: 'Most of the global stylesheet is unused on each page',
      impact: '122 KB of global CSS (20 KB compressed) blocks the first paint; the front page uses 6–8% of it, the dashboard and lesson page 13–18%.',
      fix: 'Move rules that belong to one page into that page’s own styles, step by step, measuring each step.',
    },
    ar: {
      title: 'معظم ملف التنسيق العام لا يُستخدم في كل صفحة',
      impact: 'ملف التنسيق العام بحجم 122 كيلوبايت، أي 20 كيلوبايت مضغوطًا، يؤخر أول عرض. الصفحة الرئيسية تستخدم 6 إلى 8% منه، واللوحة وصفحة الدرس 13 إلى 18%.',
      fix: 'نقل القواعد الخاصة بصفحة واحدة إلى تنسيق تلك الصفحة، خطوة بخطوة مع قياس كل خطوة.',
    },
  },
  {
    id: 'cache-headers', area: 'performance', severity: 'medium', status: 'fixed', where: 'backend/DevPath.Api/Middleware/StaticCaching.cs',
    en: {
      title: 'Compressed files and fonts were cached for an hour or not at all',
      impact: 'Browsers asked the slow host again every hour for scripts and styles, and for fonts on every visit.',
      fix: 'One rule for every file with a content hash in its name: kept for a year. Checked on the live site.',
    },
    ar: {
      title: 'الملفات المضغوطة والخطوط كانت تُحفظ ساعة واحدة أو لا تُحفظ',
      impact: 'كان المتصفح يسأل الاستضافة البطيئة كل ساعة عن السكربتات والتنسيقات، وعن الخطوط في كل زيارة.',
      fix: 'قاعدة واحدة لكل ملف في اسمه بصمة محتواه: يُحفظ لمدة سنة. تم التحقق على الموقع المنشور.',
    },
  },
  {
    id: 'layout-shift', area: 'ux', severity: 'medium', status: 'fixed', where: 'frontend/src/app/layout/shell.component.ts',
    en: {
      title: 'The page jumped down when the top bar appeared',
      impact: 'While "/" decided between the front page and the dashboard, the top bar was missing, then pushed the content down by its height.',
      fix: 'An empty space of the bar’s height is kept while deciding. Shift on a phone: front page 0.076 to 0, dashboard 0.096 to 0.022.',
    },
    ar: {
      title: 'الصفحة كانت تتحرك لأسفل عند ظهور الشريط العلوي',
      impact: 'أثناء تحديد ما يعرضه المسار الرئيسي، الصفحة الرئيسية أو لوحة المتعلم، كان الشريط العلوي غائبًا ثم يظهر فيدفع المحتوى لأسفل.',
      fix: 'مساحة فارغة بارتفاع الشريط تبقى أثناء التحديد. التحرك على الهاتف: الصفحة الرئيسية من 0.076 إلى 0، واللوحة من 0.096 إلى 0.022.',
    },
  },
  {
    id: 'console-401', area: 'seo', severity: 'low', status: 'approval', where: 'GET /api/auth/me',
    en: {
      title: 'A visitor without an account sees an error in the browser console',
      impact: 'The app asks "who am I" and gets 401, which browsers log as an error; Lighthouse best practices 96 instead of 100.',
      fix: 'Answer that request with "nobody" instead of an error. It changes an API answer the app relies on, so it needs your decision.',
    },
    ar: {
      title: 'الزائر بدون حساب يرى خطأ في وحدة تحكم المتصفح',
      impact: 'التطبيق يسأل عن المستخدم الحالي ويحصل على الرمز 401، فيسجله المتصفح كخطأ. نتيجة الممارسات الجيدة في Lighthouse هي 96 بدل 100.',
      fix: 'الرد على هذا الطلب بأنه لا يوجد مستخدم بدل الخطأ. هذا يغيّر ردًا يعتمد عليه التطبيق، فيحتاج قرارك.',
    },
  },
  {
    id: 'accessibility', area: 'accessibility', severity: 'none', status: 'ok', where: 'axe-core 4, Lighthouse',
    en: {
      title: 'No accessibility problems found',
      impact: 'axe found nothing on 24 page views (3 pages, 2 languages, light and dark, phone and desktop); Lighthouse accessibility 100.',
      fix: 'Keep checking each new page the same way.',
    },
    ar: {
      title: 'لا توجد مشاكل في سهولة الوصول',
      impact: 'لم يجد axe أي مشكلة في 24 عرضًا: ثلاث صفحات بلغتين، فاتح وداكن، هاتف وحاسوب. ونتيجة Lighthouse لسهولة الوصول 100.',
      fix: 'فحص كل صفحة جديدة بنفس الطريقة.',
    },
  },
  {
    id: 'seo', area: 'seo', severity: 'low', status: 'ok', where: 'frontend/src/index.html, public/robots.txt, public/sitemap.xml',
    en: {
      title: 'Search basics are in place',
      impact: 'Lighthouse SEO 100; link previews, robots.txt and a sitemap exist. Public pages have no canonical link (minor).',
      fix: 'Add a canonical link per public page when more public pages are added.',
    },
    ar: {
      title: 'أساسيات محركات البحث موجودة',
      impact: 'نتيجة Lighthouse لمحركات البحث 100، ومعاينات الروابط وملف robots.txt وخريطة الموقع موجودة. الصفحات العامة بدون رابط أساسي، وهذا أمر بسيط.',
      fix: 'إضافة رابط أساسي لكل صفحة عامة عند إضافة صفحات عامة أخرى.',
    },
  },
  {
    id: 'one-identity', area: 'design', severity: 'medium', status: 'approval', where: 'frontend/src/skins.css',
    en: {
      title: 'Six top bar colours make the site feel like several products',
      impact: 'Each page group borrows the colours of a familiar app; moving between groups changes the whole bar.',
      fix: 'Concepts A, B and C give the site one identity (skins off). Choose one, or keep the skins, in the Concepts tab.',
    },
    ar: {
      title: 'ستة ألوان للشريط العلوي تجعل الموقع يبدو كعدة منتجات',
      impact: 'كل مجموعة صفحات تستعير ألوان تطبيق مشهور، فيتغير الشريط كله عند الانتقال بين المجموعات.',
      fix: 'الاتجاهات أ وب وج تعطي الموقع هوية واحدة بدون ألوان المجموعات. اختر واحدًا، أو أبقِ الألوان، من تبويب الاتجاهات.',
    },
  },
  {
    id: 'hero-actions', area: 'ux', severity: 'medium', status: 'approval', where: 'frontend/src/app/features/landing/landing.page.html',
    en: {
      title: 'Three equal buttons compete at the top of the front page',
      impact: 'Create account, Start here and Sign in look the same, so none leads.',
      fix: 'In every concept, Create account stays the one primary button and the others are quieter.',
    },
    ar: {
      title: 'ثلاثة أزرار متساوية تتنافس أعلى الصفحة الرئيسية',
      impact: 'أزرار إنشاء الحساب وابدأ من هنا وتسجيل الدخول لها نفس الشكل، فلا يقود أي منها.',
      fix: 'في كل الاتجاهات يبقى زر إنشاء الحساب هو الزر الرئيسي الوحيد، والبقية أهدأ.',
    },
  },
  {
    id: 'arabic-serif', area: 'design', severity: 'low', status: 'approval', where: 'frontend/package.json (a font package)',
    en: {
      title: 'Concept A needs an Arabic serif font for its headings',
      impact: 'Without it, Arabic headings in the study notebook keep the current sans font.',
      fix: 'Add an open-licence Arabic Naskh font (about 40 KB, loaded only by that design). It adds a package, so it needs your decision.',
    },
    ar: {
      title: 'الاتجاه أ يحتاج خطًا عربيًا مزخرفًا لعناوينه',
      impact: 'بدونه تبقى العناوين العربية في دفتر المذاكرة بالخط الحالي.',
      fix: 'إضافة خط نسخ عربي برخصة مفتوحة، بحجم 40 كيلوبايت تقريبًا ويُحمّل مع هذا التصميم فقط. هذا يضيف حزمة للمشروع، فيحتاج قرارك.',
    },
  },
];
