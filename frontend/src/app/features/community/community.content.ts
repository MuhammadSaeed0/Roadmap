import { Lang } from '../../core/i18n/i18n.service';

/** One beginner question with a short answer; `link` points at the page that helps with it. */
export interface Faq {
  question: string;
  answer: string;
  link?: { path: string; label: string };
}

/**
 * The five questions beginners ask most, shown on /discussions while discussions are off (community.page.ts).
 * Written for someone who has never programmed and arrived from a YouTube link on a phone.
 */
export function beginnerFaqs(lang: Lang): readonly Faq[] {
  return lang === 'ar' ? AR : EN;
}

const AR: readonly Faq[] = [
  {
    question: 'أبدأ منين؟',
    answer: 'لو عمرك ما كتبت كود، ابدأ بصفحة «قبل الخريطة»: فيها فيديوهات قصيرة تجهّزك، وبعدها ابدأ المرحلة الأولى في الخريطة بالترتيب. ولو عندك خبرة، اعمل اختبار تحديد المستوى علشان تتخطى اللي تعرفه.',
    link: { path: '/pre-roadmap', label: 'قبل الخريطة' },
  },
  {
    question: 'لازم أكون شاطر في الرياضيات أو معايا شهادة كمبيوتر؟',
    answer: 'لا. تطوير المواقع محتاج حساب بسيط وتفكير منطقي، وده بيتعلم بالتمرين. ناس كتير بتدخل المجال من تخصصات تانية، والشركات بتبص على مشاريعك ومهاراتك أكتر من شهادتك.',
  },
  {
    question: 'إنجليزيتي ضعيفة، أقدر أتعلم؟',
    answer: 'أيوه. الشرح هنا بالعربي، والفيديوهات عربي وإنجليزي. كلمات الكود نفسها قليلة وبتحفظها بالاستخدام. حسّن القراءة بالإنجليزي واحدة واحدة، لأن رسائل الأخطاء والتوثيق غالبًا بالإنجليزي.',
  },
  {
    question: 'محتاج قد إيه لحد أول شغل؟',
    answer: 'مفيش رقم ثابت؛ بيعتمد على وقتك اليومي وقد إيه بتتمرن. المذاكرة كل يوم ولو ساعتين أحسن من أيام طويلة متقطعة. خلّص مشاريع الخريطة، وجهّز سيرتك الذاتية من صفحة السيرة الذاتية لما توصل للمراحل الأخيرة.',
    link: { path: '/roadmap', label: 'الخريطة' },
  },
  {
    question: 'محتاج جهاز قوي؟',
    answer: 'لا. أي لابتوب فيه 8 جيجا رام يكفي لـ VS Code و.NET وAngular. وتقدر تبدأ النهارده من غير ما تسطّب حاجة: ساحة التجربة في الموقع بتشغّل الكود في المتصفح، حتى من الموبايل.',
    link: { path: '/playground', label: 'ساحة التجربة' },
  },
];

const EN: readonly Faq[] = [
  {
    question: 'Where do I start?',
    answer: 'If you have never written code, start with the “Before the roadmap” page: short videos that get you ready. Then follow phase 1 of the roadmap in order. If you already know some programming, take the placement check to skip what you know.',
    link: { path: '/pre-roadmap', label: 'Before the roadmap' },
  },
  {
    question: 'Do I need to be good at maths or have a computer science degree?',
    answer: 'No. Web development needs basic arithmetic and logical thinking, and both grow with practice. Many developers come from other fields, and employers look at your projects and skills more than your degree.',
  },
  {
    question: 'My English is weak. Can I still learn?',
    answer: 'Yes. The lessons here are in Arabic, and the videos are in Arabic and English. The words used in code are few and you learn them by using them. Keep improving your English reading, because error messages and documentation are mostly in English.',
  },
  {
    question: 'How long until my first job?',
    answer: 'There is no fixed number: it depends on your daily time and how much you practise. Studying every day, even two hours, beats long irregular sessions. Finish the roadmap’s projects, and build your CV on the CV page when you reach the last phases.',
    link: { path: '/roadmap', label: 'Roadmap' },
  },
  {
    question: 'Do I need a powerful computer?',
    answer: 'No. Any laptop with 8 GB of RAM runs VS Code, .NET and Angular. You can also start today without installing anything: the site’s playground runs code in the browser, even on a phone.',
    link: { path: '/playground', label: 'Playground' },
  },
];
