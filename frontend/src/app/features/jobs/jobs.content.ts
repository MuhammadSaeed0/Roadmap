/**
 * The words of /jobs, in Arabic and English: for a beginner looking for a first .NET or Angular job in Egypt and the
 * Gulf. The skills follow the roadmap's November 2026 review of real job ads (the same review that set its phases).
 * No salary figures and no promise of a job: the page says so.
 */
export interface JobRole { id: string; title: string; titleEn: string; what: string; skills: string[]; first: string[]; phase: string; }
/** A requirement of a role card, with the job-ad skill tag it matches (skill-tags.json), if any. */
export interface JobSkill { text: string; tag: string | null; }

/**
 * The skill tag of each requirement of each role card, in the order of the card's skills (the same in both languages).
 * Only the tag keys live here; which topics teach a tag comes from the server (/api/market-gap), never from the app.
 * A general line ("all the backend skills above") has none.
 */
export const ROLE_SKILL_TAGS: Record<string, readonly (string | null)[]> = {
  backend: ['csharp', 'aspnet-core', 'ef-core', 'sql-server', 'git', 'unit-testing'],
  fullstack: [null, 'typescript', 'angular', 'full-stack', 'html-css'],
  support: ['sql', 'rest-api', 'debugging', 'git', 'communication'],
};

/** A role card's requirements with their tags. */
export function roleSkills(role: JobRole): JobSkill[] {
  const tags = ROLE_SKILL_TAGS[role.id] ?? [];
  return role.skills.map((text, i) => ({ text, tag: tags[i] ?? null }));
}
export interface JobBoard { name: string; url: string; where: string; }
export interface JobsDoc {
  title: string; lead: string; noPromise: string;
  rolesTitle: string; skillsLabel: string; firstLabel: string; phaseLink: string; roles: JobRole[];
  boardsTitle: string; boardsLead: string; boards: JobBoard[]; sendTitle: string; send: string[];
  cvTitle: string; cvLead: string; cv: { heading: string; text: string }[]; cvAction: string; cvActionGuest: string;
  talkTitle: string; talkLead: string; talk: string[]; talkExample: string;
}

/** The job boards, the same in both languages (names are brands). */
const BOARDS_EG = ['Wuzzuf', 'LinkedIn Jobs'];
const BOARDS: Record<string, string> = {
  Wuzzuf: 'https://wuzzuf.net/', 'LinkedIn Jobs': 'https://www.linkedin.com/jobs/', Bayt: 'https://www.bayt.com/',
  GulfTalent: 'https://www.gulftalent.com/', 'Naukrigulf': 'https://www.naukrigulf.com/',
};
const boards = (egypt: string, gulf: string): JobBoard[] => Object.entries(BOARDS).map(([name, url]) => ({
  name, url, where: BOARDS_EG.includes(name) ? (name === 'LinkedIn Jobs' ? `${egypt} / ${gulf}` : egypt) : gulf,
}));

const AR: JobsDoc = {
  title: 'أول شغل كمطوّر ‎.NET أو Angular',
  lead: 'دليل للمبتدئ اللي بيدوّر على أول شغل في مصر أو الخليج: تقدّم على إيه، الشركات بتطلب إيه، تبعت إيه، وتتكلم إزاي عن مشاريعك.',
  noPromise: 'الصفحة دي مش وعد بشغل، ومش فيها أرقام مرتبات. المرتبات بتختلف حسب البلد والشركة، فشوف الأرقام في الإعلانات نفسها.',
  rolesTitle: 'الوظايف اللي المبتدئ بيتقدّم عليها فعلًا',
  skillsLabel: 'بيطلبوا إيه دلوقتي', firstLabel: 'اتعلّم الأول', phaseLink: 'افتح المرحلة في الخريطة',
  roles: [
    {
      id: 'backend', title: 'مطوّر ‎.NET باك إند مبتدئ', titleEn: 'Junior .NET Backend Developer', phase: '/roadmap',
      what: 'بتبني الـ API اللي التطبيقات بتكلمها، وبتتعامل مع قاعدة البيانات.',
      skills: ['C# والبرمجة الكائنية OOP', 'ASP.NET Core Web API', 'SQL و Entity Framework Core', 'SQL Server', 'Git و GitHub', 'أساسيات الاختبارات Unit Testing'],
      first: ['أساسيات C# والـ OOP', 'ASP.NET Core Web API', 'قواعد البيانات و EF Core'],
    },
    {
      id: 'fullstack', title: 'مطوّر Full-Stack مبتدئ بـ ‎.NET و Angular', titleEn: 'Junior Full-Stack Developer (.NET + Angular)', phase: '/roadmap',
      what: 'بتشتغل على الاتنين: الـ API والشاشات اللي المستخدم بيشوفها.',
      skills: ['كل مهارات الباك إند اللي فوق', 'TypeScript', 'Angular: components و services و routing و forms', 'ربط Angular بـ ASP.NET Core', 'HTML و CSS'],
      first: ['نفس بداية الباك إند', 'TypeScript', 'Angular', 'ربط الاتنين في مشروع واحد'],
    },
    {
      id: 'support', title: 'مهندس دعم تطبيقات مبتدئ', titleEn: 'Junior Application Support Engineer', phase: '/roadmap',
      what: 'بتتابع مشاكل التطبيقات اللي شغالة عند العملاء: تقرا الـ logs، وتدوّر في قاعدة البيانات، وتوصّل المشكلة للمطوّرين أو تحلها.',
      skills: ['SQL: تكتب queries وتقرا البيانات', 'فهم إزاي الـ API والتطبيق بيشتغلوا', 'قراية الـ logs والأخطاء', 'Git', 'تواصل كويس مع العملاء والفريق'],
      first: ['قواعد البيانات و SQL', 'SQL Server', 'أساسيات C# و ASP.NET Core عشان تفهم الكود'],
    },
  ],
  boardsTitle: 'الإعلانات فين، وتبعت إيه',
  boardsLead: 'دوّر بالاسم الإنجليزي للوظيفة، زي Junior .NET Developer، وفلتر على مستوى الخبرة Entry level.',
  boards: boards('مصر', 'الخليج'),
  sendTitle: 'تبعت إيه مع كل تقديم',
  send: [
    'سيرة ذاتية PDF في صفحة واحدة، بالإنجليزي.',
    'لينك GitHub فيه مشروعين أو تلاتة، وكل مشروع ليه README بيشرح هو إيه وإزاي يشتغل.',
    'لينك بروفايل LinkedIn متظبط، بنفس المعلومات اللي في الـ CV.',
    'رسالة قصيرة، تلات أو أربع سطور، تقول فيها إنت مين، وليه الوظيفة دي، ولينك أحسن مشروع عندك.',
  ],
  cvTitle: 'مثال CV لحد ملوش خبرة شغل',
  cvLead: 'من غير خبرة، المشاريع هي اللي بتتكلم عنك. رتّب الـ CV كده:',
  cv: [
    { heading: 'الاسم والتواصل', text: 'الاسم، المدينة، الإيميل، رقم الموبايل، ولينكات GitHub و LinkedIn.' },
    { heading: 'ملخص', text: 'سطرين: إنت مطوّر إيه، وبتعرف تعمل إيه، وبتدوّر على إيه. مثلًا: مطوّر ‎.NET مبتدئ بنيت API كاملة بـ ASP.NET Core و SQL Server.' },
    { heading: 'المهارات', text: 'اللي اتعلمته واستخدمته فعلًا بس، مقسّم: لغات، Frameworks، قواعد بيانات، أدوات.' },
    { heading: 'المشاريع', text: 'أهم جزء. لكل مشروع: اسمه، سطر بيقول بيعمل إيه، التقنيات، وأهم حاجة عملتها إنت، ولينك الكود.' },
    { heading: 'التعليم والشهادات', text: 'الكلية أو الدراسة، وشهادات المراحل اللي خلّصتها بلينك التحقق.' },
    { heading: 'اللغات', text: 'العربي، ومستواك في الإنجليزي بصراحة.' },
  ],
  cvAction: 'اعمل الـ CV بمنشئ السيرة الذاتية',
  cvActionGuest: 'اعمل حساب وابدأ الـ CV',
  talkTitle: 'تتكلم إزاي عن مشاريع الموقع في المقابلة',
  talkLead: 'قول بوضوح إنه مشروع تعليمي، وركّز على اللي عملته إنت. رتّب كلامك كده:',
  talk: [
    'المشكلة: المشروع بيحل إيه، في جملة واحدة.',
    'اللي عملته إنت: الأجزاء اللي كتبتها بإيدك، مش المشروع كله.',
    'قرار تقني وسببه: ليه اخترت الطريقة دي، وإيه البديل اللي ما اخترتوش.',
    'مشكلة واجهتك: إيه اللي ما اشتغلش، ودوّرت إزاي، وحليتها إزاي.',
    'هتحسّن إيه: لو هتكمل فيه، هتضيف أو تغيّر إيه.',
  ],
  talkExample: 'مثال: «عملت API لإدارة المهام بـ ASP.NET Core و EF Core. الصعب كان إن الصفحات بقت بطيئة لما البيانات كترت، فاستخدمت pagination وظبطت الـ queries، والوقت قلّ بشكل واضح. لو هكمل، هضيف اختبارات للـ services.»',
};

const EN: JobsDoc = {
  title: 'Your first job as a .NET or Angular developer',
  lead: 'A guide for a beginner looking for a first job in Egypt or the Gulf: what to apply for, what companies ask for, what to send, and how to talk about your projects.',
  noPromise: 'This page is not a promise of a job, and it has no salary figures. Salaries vary by country and company, so check the numbers in the ads themselves.',
  rolesTitle: 'The jobs beginners really apply for',
  skillsLabel: 'What they ask for now', firstLabel: 'Learn first', phaseLink: 'Open the roadmap',
  roles: [
    {
      id: 'backend', title: 'Junior .NET Backend Developer', titleEn: 'Junior .NET Backend Developer', phase: '/roadmap',
      what: 'You build the API that apps talk to, and work with the database.',
      skills: ['C# and object-oriented programming', 'ASP.NET Core Web API', 'SQL and Entity Framework Core', 'SQL Server', 'Git and GitHub', 'Unit testing basics'],
      first: ['C# fundamentals and OOP', 'ASP.NET Core Web API', 'Databases and EF Core'],
    },
    {
      id: 'fullstack', title: 'Junior Full-Stack Developer (.NET + Angular)', titleEn: 'Junior Full-Stack Developer (.NET + Angular)', phase: '/roadmap',
      what: 'You work on both: the API and the screens the user sees.',
      skills: ['All the backend skills above', 'TypeScript', 'Angular: components, services, routing and forms', 'Connecting Angular to ASP.NET Core', 'HTML and CSS'],
      first: ['The same start as backend', 'TypeScript', 'Angular', 'Connecting the two in one project'],
    },
    {
      id: 'support', title: 'Junior Application Support Engineer', titleEn: 'Junior Application Support Engineer', phase: '/roadmap',
      what: 'You follow up problems in apps customers use: read the logs, look in the database, and pass the problem to developers or fix it.',
      skills: ['SQL: writing queries and reading data', 'Understanding how an API and an app work', 'Reading logs and errors', 'Git', 'Clear communication with customers and the team'],
      first: ['Databases and SQL', 'SQL Server', 'C# and ASP.NET Core basics, to read the code'],
    },
  ],
  boardsTitle: 'Where the ads are, and what to send',
  boardsLead: 'Search for the job title in English, such as Junior .NET Developer, and filter for Entry level.',
  boards: boards('Egypt', 'Gulf'),
  sendTitle: 'What to send with each application',
  send: [
    'A one-page CV as a PDF, in English.',
    'A GitHub link with two or three projects, each with a README that says what it is and how to run it.',
    'A LinkedIn profile link, with the same information as your CV.',
    'A short message, three or four lines: who you are, why this job, and a link to your best project.',
  ],
  cvTitle: 'An example CV with no work experience',
  cvLead: 'Without experience, your projects speak for you. Order the CV like this:',
  cv: [
    { heading: 'Name and contact', text: 'Name, city, email, phone, and your GitHub and LinkedIn links.' },
    { heading: 'Summary', text: 'Two lines: what kind of developer you are, what you can build, and what you are looking for. For example: Junior .NET developer who built a full API with ASP.NET Core and SQL Server.' },
    { heading: 'Skills', text: 'Only what you have learned and used, grouped: languages, frameworks, databases, tools.' },
    { heading: 'Projects', text: 'The most important part. For each: its name, one line on what it does, the technologies, the main thing you built, and the code link.' },
    { heading: 'Education and certificates', text: 'Your degree or studies, and the certificates of the phases you finished, with their verification links.' },
    { heading: 'Languages', text: 'Arabic, and your honest level of English.' },
  ],
  cvAction: 'Build your CV with the CV builder',
  cvActionGuest: 'Create an account and start your CV',
  talkTitle: 'How to talk about the site’s projects in an interview',
  talkLead: 'Say clearly that it is a learning project, and focus on what you did. Order it like this:',
  talk: [
    'The problem: what the project solves, in one sentence.',
    'What you did: the parts you wrote yourself, not the whole project.',
    'A technical decision and why: why you chose that way, and the option you didn’t take.',
    'A problem you hit: what didn’t work, how you investigated, and how you fixed it.',
    'What you would improve: what you would add or change if you kept going.',
  ],
  talkExample: 'For example: “I built a task management API with ASP.NET Core and EF Core. The hard part was that pages got slow as the data grew, so I added pagination and tuned the queries, and the response time dropped clearly. Next, I would add tests for the services.”',
};

export function jobsDoc(lang: 'ar' | 'en'): JobsDoc {
  return lang === 'ar' ? AR : EN;
}
