/**
 * The words of /faq, in Arabic and English. Every answer describes what the site does today; anything that depends
 * on the owner (the contact address and WhatsApp number, the learners' group links) comes from core/site-owner.ts and Community:Links,
 * and is left out when empty. No promise about jobs or salaries.
 *
 * {hours} is the total of the published roadmap's lesson estimates (the same sum /roadmap shows); while it can't be
 * read, the answer uses `hoursUnknown` instead.
 */
export interface FaqLink { path: string; label: string; }
export interface FaqItem { id: string; question: string; answer: string[]; link?: FaqLink; }
export interface FaqDoc { title: string; lead: string; items: FaqItem[]; hoursUnknown: string; contactTitle: string; }

const AR: FaqDoc = {
  title: 'أسئلة شائعة',
  lead: 'إجابات قصيرة على أكتر الأسئلة اللي بتوصلنا قبل ما الناس تبدأ.',
  hoursUnknown: 'كل مرحلة في الخريطة مكتوب جنبها الوقت المتوقع للدروس.',
  contactTitle: 'تقدر توصلنا من هنا:',
  items: [
    {
      id: 'free', question: 'الموقع مجاني بجد؟',
      answer: ['أيوه. الخريطة والدروس والفيديوهات والتمارين والمشاريع وأسئلة المقابلات كلها مجانية، ومفيش اشتراك ولا جزء مقفول بفلوس.',
        'محتاج بس تعمل حساب بإيميلك عشان نحفظ تقدمك وملاحظاتك.'],
      link: { path: '/sign-up', label: 'اعمل حساب مجاني' },
    },
    {
      id: 'english', question: 'لازم أكون بعرف إنجليزي؟',
      answer: ['مش لازم تكون شاطر فيه. الموقع والدروس بالعربي، وفيه نسخة إنجليزي كمان لو حابب تذاكر بيها.',
        'الكود نفسه بيتكتب بكلمات إنجليزي زي class و if، ودي بتتعلمها مع الوقت. وقاموس المصطلحات بيشرح كل مصطلح بالعربي.'],
    },
    {
      id: 'start', question: 'أبدأ منين لو مش فاهم أي حاجة في البرمجة؟',
      answer: ['ابدأ بصفحة «قبل خارطة الطريق»: بتشرح البرمجة يعني إيه، والمطوّر بيشتغل إزاي، ومن غير ما تعمل حساب.',
        'بعدها ادخل على أول مرحلة في الخريطة، أساسيات C#، وامشي بالترتيب.'],
      link: { path: '/pre-roadmap', label: 'قبل خارطة الطريق' },
    },
    {
      id: 'order', question: 'أتعلم ‎.NET الأول ولا Angular؟',
      answer: ['الخريطة بتبدأ بـ C# و ‎.NET: أول ست مراحل للغة نفسها، وبعدين الـ API وقواعد البيانات. بعدها TypeScript و Angular، وبعدين بتربط الاتنين ببعض في مشروع واحد.',
        'لو مشيت بالترتيب ده، هتلاقي كل مرحلة مبنية على اللي قبلها.'],
      link: { path: '/roadmap', label: 'شوف ترتيب المراحل' },
    },
    {
      id: 'time', question: 'هاخد وقت قد إيه، وأذاكر كام ساعة في الأسبوع؟',
      answer: ['وقت الدروس في الخريطة كلها حوالي {hours} ساعة. ده وقت القراية والفهم بس، والتمارين والمشاريع بياخدوا وقت زيادة بيختلف من شخص للتاني.',
        'الأهم إنك تذاكر بانتظام. مثلًا لو ذاكرت 10 ساعات في الأسبوع، هتخلص الدروس لوحدها في كام شهر، وبعدها وقت التطبيق.'],
    },
    {
      id: 'certificate', question: 'فيه شهادة؟ وهتفيدني في الشغل؟',
      answer: ['أيوه. لما تخلص مرحلة بتاخد شهادة ليها لينك، وأي حد يقدر يفتحه ويتأكد منها، وتقدر تطبعها PDF.',
        'الشهادة بتثبت إنك خلّصت المرحلة على الموقع، لكنها مش مؤهل معتمد ومش ضمان لشغل. اللي بيفرق مع الشركات أكتر هو مشاريعك وطريقة كلامك عنها في المقابلة.'],
      link: { path: '/jobs', label: 'إزاي تدوّر على أول شغل' },
    },
    {
      id: 'phone', question: 'ينفع أتعلم من الموبايل؟',
      answer: ['ينفع. الدروس والفيديوهات والاختبارات والمراجعة شغالة على الموبايل.',
        'بس كتابة الكود والمشاريع أريح بكتير على كمبيوتر أو لابتوب، فاعمل الجزء ده عليه لو تقدر.'],
    },
    {
      id: 'updated', question: 'المحتوى بيتحدّث؟',
      answer: ['أيوه. الخريطة اتراجعت آخر مرة في نوفمبر 2026 على إعلانات شغل حقيقية لمطوري ‎.NET و Angular، واتضاف لها مواضيع على أساسها.',
        'وبنصلّح الدروس أول ما حد يبلّغ عن غلطة.'],
    },
    {
      id: 'contact', question: 'لقيت غلطة أو عندي سؤال، أعمل إيه؟',
      answer: ['ابعتلنا على واتساب أو في جروب المتعلمين من الزراير اللي تحت. قول اسم الدرس والغلطة فين، وهنصلّحها.'],
    },
  ],
};

const EN: FaqDoc = {
  title: 'Frequently asked questions',
  lead: 'Short answers to the questions people ask most before they start.',
  hoursUnknown: 'Each phase on the roadmap shows its estimated lesson time.',
  contactTitle: 'You can reach us here:',
  items: [
    {
      id: 'free', question: 'Is the site really free?',
      answer: ['Yes. The roadmap, lessons, videos, exercises, projects and interview questions are all free. There is no subscription and nothing behind a paywall.',
        'You only need an account with your email, so your progress and notes are saved.'],
      link: { path: '/sign-up', label: 'Create a free account' },
    },
    {
      id: 'english', question: 'Do I need to know English?',
      answer: ['Not well. The site and the lessons are in Arabic, with an English version too if you prefer it.',
        'Code itself uses English words such as class and if; you pick those up as you go, and the glossary explains every term in Arabic.'],
    },
    {
      id: 'start', question: 'Where do I start if I know nothing about programming?',
      answer: ['Start with the Pre-Roadmap page: what programming is and how a developer works, no account needed.',
        'Then open the first phase of the roadmap, C# Fundamentals, and go in order.'],
      link: { path: '/pre-roadmap', label: 'Pre-Roadmap' },
    },
    {
      id: 'order', question: '.NET first or Angular first?',
      answer: ['The roadmap starts with C# and .NET: the language first, then the API and databases. Then TypeScript and Angular, and then you connect the two in one project.',
        'Going in that order, each phase builds on the one before it.'],
      link: { path: '/roadmap', label: 'See the order of the phases' },
    },
    {
      id: 'time', question: 'How long does it take, and how many hours a week?',
      answer: ['The lessons on the whole roadmap add up to about {hours} hours. That is reading and understanding only; exercises and projects take extra time, which differs from person to person.',
        'Studying regularly matters most. At 10 hours a week, for example, the lessons alone take a few months, and practice comes on top.'],
    },
    {
      id: 'certificate', question: 'Do I get a certificate, and does it help me get a job?',
      answer: ['Yes. Each phase you finish gives you a certificate with a link anyone can open to check it, and you can print it to PDF.',
        'It shows that you finished the phase on this site. It is not an accredited qualification and does not guarantee a job: your projects, and how you talk about them in an interview, matter more to employers.'],
      link: { path: '/jobs', label: 'How to look for a first job' },
    },
    {
      id: 'phone', question: 'Can I learn from my phone?',
      answer: ['Yes. Lessons, videos, quizzes and review work on a phone.',
        'Writing code and building projects is much easier on a computer or laptop, so do that part there if you can.'],
    },
    {
      id: 'updated', question: 'Is the content kept up to date?',
      answer: ['Yes. The roadmap was last reviewed in November 2026 against real .NET and Angular job ads, and topics were added from that review.',
        'Lessons are corrected as soon as someone reports a mistake.'],
    },
    {
      id: 'contact', question: 'How do I report a mistake or ask a question?',
      answer: ['Message us on WhatsApp or post in the learners’ group, with the buttons below. Name the lesson and where the mistake is, and we will fix it.'],
    },
  ],
};

export function faqDoc(lang: 'ar' | 'en'): FaqDoc {
  return lang === 'ar' ? AR : EN;
}
