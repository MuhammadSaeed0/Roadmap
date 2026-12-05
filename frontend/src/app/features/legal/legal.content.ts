import { LEGAL_UPDATED, SITE_OWNER, SiteOwner, whatsappLocal } from '../../core/site-owner';

/**
 * The words of the About page, the privacy policy and the terms, in Arabic and English. They describe what the site
 * really does (checked against the code on 2026-12-04): accounts with a hashed password, private learning data, code
 * that runs in the browser, aggregate page counts with no person attached, one sign-in cookie, Brevo for email,
 * MonsterASP.NET for hosting, YouTube videos in privacy-enhanced mode. Change them when any of that changes.
 */
export interface DocSection { heading: string; paragraphs?: string[]; items?: string[]; }
export interface LegalDoc { title: string; lead: string; sections: DocSection[]; }
export type DocKind = 'about' | 'privacy' | 'terms';
type Owner = Readonly<SiteOwner>;

const NET = '.NET';

/**
 * Splits text into Latin runs (words, numbers, dates, emails) and the rest, so the page can isolate each Latin run.
 * Latin words separated only by spaces or "+" stay one run ("ASP.NET Core Web API", ".NET + Angular"), so their order
 * holds inside Arabic; C# and C++ keep their signs.
 */
export function textRuns(text: string): { text: string; ltr: boolean }[] {
  const out: { text: string; ltr: boolean }[] = [];
  let last = 0;
  const word = String.raw`\.?[A-Za-z0-9](?:[A-Za-z0-9.@_\-]*[A-Za-z0-9])?[#+]*`;
  for (const m of text.matchAll(new RegExp(String.raw`${word}(?:(?: \+ | )${word})*`, 'g'))) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index), ltr: false });
    out.push({ text: m[0], ltr: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), ltr: false });
  return out;
}

/** How to reach the owner, in a sentence; the contact email when there is one, else WhatsApp, else the footer's links. */
function contact(lang: 'ar' | 'en', owner: Owner): string {
  if (owner.email) return lang === 'ar' ? `راسلنا على ${owner.email}` : `write to ${owner.email}`;
  if (owner.whatsapp) return lang === 'ar' ? `كلمنا على واتساب على رقم ${whatsappLocal(owner.whatsapp)}` : `message us on WhatsApp at +${owner.whatsapp.replace(/\D/g, '')}`;
  return lang === 'ar' ? 'تواصل معانا من الروابط اللي في آخر الصفحة' : 'contact us through the links at the bottom of the page';
}

export function legalDoc(kind: DocKind, lang: 'ar' | 'en', owner: Owner = SITE_OWNER): LegalDoc {
  return lang === 'ar' ? arabic(kind, owner) : english(kind, owner);
}

function arabic(kind: DocKind, owner: Owner): LegalDoc {
  switch (kind) {
    case 'about':
      return {
        title: 'من نحن',
        lead: 'مين بيعمل «مسار المبرمج»، وليه هو مجاني.',
        sections: [
          {
            heading: 'مين بيعمل الموقع',
            paragraphs: [
              owner.nameAr ? `أنا ${owner.nameAr}، مطوّر ${NET} من مصر، وأنا اللي ببني «مسار المبرمج».` : `أنا مطوّر ${NET} من مصر، وأنا اللي ببني «مسار المبرمج».`,
              `ناس كتير بتبدأ البرمجة كانت بتسألني نفس السؤال: أتعلم إيه، وبأي ترتيب؟ علشان كده عملت خارطة طريق واحدة مترتبة من أول سطر كود لحد أول شغل كمطوّر ${NET} و Angular، بدروس بالعربي والإنجليزي، وتمارين، ومشاريع حقيقية.`,
            ],
          },
          {
            heading: 'ليه مجاني؟',
            paragraphs: [
              'لأن أول خطوة في البرمجة لازم تكون متاحة لأي حد، مهما كانت ظروفه. مفيش اشتراك ولا دروس مقفولة بفلوس.',
              'كل اللي محتاجه حساب ببريدك الإلكتروني، علشان نحفظلك تقدّمك وترجع تكمّل من أي جهاز.',
            ],
          },
        ],
      };
    case 'privacy':
      return {
        title: 'سياسة الخصوصية',
        lead: `الصفحة دي بتشرح بنحتفظ بإيه لما تستخدم «مسار المبرمج»، وليه، ومين يقدر يشوفه. آخر تحديث: ${LEGAL_UPDATED}.`,
        sections: [
          {
            heading: 'البيانات اللي بنحتفظ بيها',
            items: [
              'حسابك: اسمك وبريدك الإلكتروني وكلمة المرور، ورقم موبايلك لو كتبته (هو اختياري). كلمة المرور بتتخزن مشفّرة تشفيرًا لا يمكن عكسه، ومحدش يقدر يقراها، ولا إحنا.',
              'تقدّمك في التعلّم: المواضيع اللي خلّصتها، ونتايج الاختبارات، والتمارين اللي سلّمتها، وتقييمك لأسئلة المقابلات، وجلسات المذاكرة والمراجعة.',
              'اللي بتكتبه: ملاحظاتك، وبيانات سيرتك الذاتية، ومشاريع ساحة الكود اللي بتحفظها، وروابط مستودعات مشاريعك.',
              'إحصاءات عامة: عدد زيارات كل صفحة في اليوم، والمصدر اللي الزوّار جايين منه (زي يوتيوب). الأرقام دي مش مربوطة باسمك ولا بحسابك.',
            ],
          },
          {
            heading: 'مين يقدر يشوف بياناتك',
            items: [
              'بريدك وتقدّمك وملاحظاتك وسيرتك الذاتية ومشاريعك المحفوظة خاصة بحسابك، ومحدش غيرك يشوفها.',
              'رقم موبايلك، لو كتبته، مش بيظهر لأي حد على الموقع. بيشوفه مسؤولو الموقع بس، وبنستخدمه للتواصل معاك بخصوص حسابك لو الإيميل موصلش.',
              'اللي بتختار تنشره بس هو اللي بيظهر لغيرك: ملفك العام لو فعّلته، والشهادة لما تشارك رابطها (أي حد معاه الرابط يقدر يتأكد منها)، وأي حاجة تكتبها في المناقشات أو مراجعات المشاريع.',
              'مش بنبيع بياناتك، ومش بنشاركها مع معلنين.',
            ],
          },
          {
            heading: 'الكود اللي بتكتبه',
            items: [
              'الكود في ساحة الكود والتمارين بيشتغل جوه المتصفح بتاعك نفسه، ومش بيتبعت لسيرفر علشان يتنفّذ.',
              'لو حفظت مشروعًا أو سلّمت تمرينًا، الكود بيتخزن في حسابك علشان ترجعله من أي جهاز.',
            ],
          },
          {
            heading: 'الكوكيز والتخزين في المتصفح',
            items: [
              'بنستخدم كوكي واحدة لتسجيل الدخول بس، وبتفضل لحد 14 يومًا من آخر استخدام للموقع.',
              'المتصفح بيحفظ اختياراتك، زي اللغة والوضع الليلي.',
              'مفيش كوكيز إعلانات، ولا أدوات تتبّع من شركات تانية.',
            ],
          },
          {
            heading: 'خدمات خارجية',
            items: [
              'الاستضافة: الموقع وبياناته على استضافة MonsterASP.NET.',
              'البريد: رسائل تأكيد الحساب واستعادة كلمة المرور والرسائل اللي بتختار تستقبلها بتتبعت عن طريق Brevo. تقدر توقف الرسائل الاختيارية من رابط إلغاء الاشتراك اللي في كل رسالة.',
              'الفيديوهات: معروضة من يوتيوب بوضع الخصوصية المحسّن، ولما تشغّل فيديو بتطبّق عليه سياسة خصوصية يوتيوب.',
            ],
          },
          {
            heading: 'حذف حسابك',
            paragraphs: [`تقدر تطلب حذف حسابك وكل بياناتك في أي وقت: ${contact('ar', owner)}، وهنحذفها في أقرب وقت ونأكدلك.`],
          },
          {
            heading: 'تغييرات على السياسة',
            paragraphs: ['لو غيّرنا حاجة في طريقة تعاملنا مع بياناتك، هنحدّث الصفحة دي وتاريخ آخر تحديث اللي فوق.'],
          },
        ],
      };
    case 'terms':
      return {
        title: 'شروط الاستخدام',
        lead: `باستخدامك «مسار المبرمج» إنت موافق على الشروط دي. آخر تحديث: ${LEGAL_UPDATED}.`,
        sections: [
          {
            heading: 'الخدمة',
            paragraphs: [
              `«مسار المبرمج» موقع تعليمي مجاني لتعلّم ${NET} و Angular. بنحاول يكون المحتوى صحيح ومحدّث، لكن الموقع مقدَّم كما هو، من غير ضمان إن المحتوى خالي من الأخطاء، ومن غير ضمان إنك هتلاقي شغل.`,
            ],
          },
          {
            heading: 'حسابك',
            items: [
              'استخدم بريدًا إلكترونيًا صحيحًا يخصّك.',
              'إنت مسؤول عن الحفاظ على كلمة المرور، وعن اللي بيحصل من حسابك.',
            ],
          },
          {
            heading: 'الاستخدام المقبول',
            items: [
              'متحاولش تخترق الموقع أو تعطّله أو تضغط عليه بطلبات كتير بشكل آلي.',
              'متنشرش في المناقشات أو مراجعات المشاريع كلامًا مسيئًا أو إعلانات أو بيانات شخص تاني.',
              'الكود اللي بتكتبه وتشغّله مسؤوليتك.',
            ],
          },
          {
            heading: 'المحتوى',
            items: [
              'الدروس والتمارين والاختبارات من إعداد الموقع، وتقدر تستخدمها في تعلّمك الشخصي.',
              'الفيديوهات ملك أصحابها على يوتيوب.',
              'اللي بتكتبه، زي ملاحظاتك وكودك وسيرتك الذاتية، ملكك إنت.',
            ],
          },
          {
            heading: 'الشهادات',
            paragraphs: ['شهادة المرحلة بتثبت إنك خلّصت مواضيع المرحلة على الموقع، وهي مش شهادة معتمدة من جهة رسمية.'],
          },
          {
            heading: 'إيقاف الحساب',
            paragraphs: ['ممكن نوقف أي حساب بيخالف الشروط دي.'],
          },
          {
            heading: 'التغييرات والتواصل',
            paragraphs: [`لو غيّرنا الشروط هنحدّث الصفحة دي وتاريخ آخر تحديث. لأي سؤال: ${contact('ar', owner)}.`],
          },
        ],
      };
  }
}

function english(kind: DocKind, owner: Owner): LegalDoc {
  switch (kind) {
    case 'about':
      return {
        title: 'About',
        lead: 'Who builds DevPath, and why it is free.',
        sections: [
          {
            heading: 'Who builds the site',
            paragraphs: [
              owner.nameEn ? `I'm ${owner.nameEn}, a .NET developer from Egypt, and I build DevPath.` : "I'm a .NET developer from Egypt, and I build DevPath.",
              'People starting out kept asking me the same question: what do I learn, and in what order? So I made one ordered roadmap from your first line of code to your first job as a .NET and Angular developer, with lessons in Arabic and English, exercises and real projects.',
            ],
          },
          {
            heading: 'Why is it free?',
            paragraphs: [
              'Because the first step into programming should be open to anyone, whatever their situation. There is no subscription and no paid lesson.',
              'All you need is an account with your email, so your progress is saved and you can carry on from any device.',
            ],
          },
        ],
      };
    case 'privacy':
      return {
        title: 'Privacy policy',
        lead: `What DevPath keeps when you use it, why, and who can see it. Last updated: ${LEGAL_UPDATED}.`,
        sections: [
          {
            heading: 'What we keep',
            items: [
              'Your account: your name, email and password, and your phone number if you gave one (it is optional). The password is stored hashed, so no one can read it, including us.',
              'Your learning progress: the topics you finished, quiz results, the exercises you submitted, your interview question ratings, and your study and review sessions.',
              'What you write: your notes, your CV details, the playground projects you save and the links to your project repositories.',
              'General statistics: how many times each page is visited per day, and where visitors come from (such as YouTube). These numbers are not linked to your name or your account.',
            ],
          },
          {
            heading: 'Who can see your data',
            items: [
              'Your email, progress, notes, CV and saved projects are private to your account. No one else sees them.',
              'Your phone number, if you gave one, is never shown on the site. Only the site administrators see it, and we use it only to reach you about your account when email doesn’t get through.',
              'Only what you choose to publish is visible to others: your public profile if you turn it on, a certificate when you share its link (anyone with the link can verify it), and anything you write in discussions or project reviews.',
              'We do not sell your data or share it with advertisers.',
            ],
          },
          {
            heading: 'The code you write',
            items: [
              'Code in the playground and in exercises runs in your own browser. It is not sent to a server to run.',
              'When you save a project or submit an exercise, the code is stored in your account so you can come back to it from any device.',
            ],
          },
          {
            heading: 'Cookies and browser storage',
            items: [
              'We use one cookie, to keep you signed in. It lasts up to 14 days after you last use the site.',
              'Your browser keeps your choices, such as the language and dark mode.',
              'There are no advertising cookies and no third-party trackers.',
            ],
          },
          {
            heading: 'Outside services',
            items: [
              'Hosting: the site and its data are hosted by MonsterASP.NET.',
              'Email: account confirmation, password reset and the emails you choose to receive are sent through Brevo. You can stop the optional emails from the unsubscribe link in each one.',
              "Videos: they play from YouTube in privacy-enhanced mode; when you play one, YouTube's privacy policy applies to it.",
            ],
          },
          {
            heading: 'Deleting your account',
            paragraphs: [`You can ask us to delete your account and all your data at any time: ${contact('en', owner)}. We delete it as soon as we can and confirm it to you.`],
          },
          {
            heading: 'Changes to this policy',
            paragraphs: ['If we change how we handle your data, we will update this page and the date above.'],
          },
        ],
      };
    case 'terms':
      return {
        title: 'Terms of use',
        lead: `By using DevPath you agree to these terms. Last updated: ${LEGAL_UPDATED}.`,
        sections: [
          {
            heading: 'The service',
            paragraphs: [
              'DevPath is a free learning site for .NET and Angular. We try to keep the content correct and up to date, but the site is provided as is, with no promise that it is free of mistakes and no promise of a job.',
            ],
          },
          {
            heading: 'Your account',
            items: [
              'Use a valid email address of your own.',
              'You are responsible for keeping your password safe and for what is done with your account.',
            ],
          },
          {
            heading: 'Acceptable use',
            items: [
              'Do not try to break into the site, disrupt it or flood it with automated requests.',
              "Do not post abusive content, advertising or someone else's personal data in discussions or project reviews.",
              'The code you write and run is your responsibility.',
            ],
          },
          {
            heading: 'Content',
            items: [
              'The lessons, exercises and quizzes are made for the site, and you may use them for your own learning.',
              'Videos belong to their creators on YouTube.',
              'What you write, such as your notes, code and CV, is yours.',
            ],
          },
          {
            heading: 'Certificates',
            paragraphs: ["A phase certificate shows you finished the phase's topics on this site. It is not an accredited qualification."],
          },
          {
            heading: 'Suspending accounts',
            paragraphs: ['We may suspend an account that breaks these terms.'],
          },
          {
            heading: 'Changes and contact',
            paragraphs: [`If we change these terms we will update this page and its date. For any question, ${contact('en', owner)}.`],
          },
        ],
      };
  }
}
