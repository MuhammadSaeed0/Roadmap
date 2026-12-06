/**
 * Interview English: nine spoken exercises for the /interviews "إنجليزي المقابلة" mode. The prompt and the model answer
 * are English (what the learner practises saying); the title, the note and the criteria are Arabic. Model answers are
 * 90–120 words, about a minute of calm speech, and talk about the kind of projects a DevPath learner builds.
 */
export type EnglishCriterionKey = 'structure' | 'clarity' | 'accuracy' | 'length';

export interface EnglishExercise {
  id: string;
  arabicTitle: string;
  /** English, one or two sentences, as the interviewer would say it. */
  prompt: string;
  timeLimitSeconds: number;
  /** English, 90–120 words. */
  modelAnswer: string;
  /** Arabic, 2–3 sentences: why the model answer works. */
  arabicNote: string;
  criteria: { key: EnglishCriterionKey; arabic: string }[];
}

export const ENGLISH_CRITERIA: EnglishCriterionKey[] = ['structure', 'clarity', 'accuracy', 'length'];

export const ENGLISH_EXERCISES: EnglishExercise[] = [
  {
    id: 'about-yourself',
    arabicTitle: 'عرّفني بنفسك',
    prompt: 'Tell me about yourself.',
    timeLimitSeconds: 90,
    modelAnswer:
      "I'm a junior .NET developer who moved into software after studying accounting. Over the last year I followed a structured roadmap: " +
      'C#, ASP.NET Core, Entity Framework Core and SQL Server on the back end, and Angular on the front end. ' +
      'I built four projects along the way; the biggest is an inventory system with a Web API, authentication, tests and an Angular dashboard, deployed online. ' +
      'What I enjoy most is turning a messy business process into clean, testable code, which my accounting background helps with. ' +
      "Now I'm looking for a team where I can ship real features, learn from code reviews and grow into a solid full-stack developer.",
    arabicNote:
      'الإجابة ماشية بترتيب واضح: إنت مين، اتعلمت إيه، عملت إيه، وعايز إيه دلوقتي. ' +
      'مفيهاش حكاية حياتك كلها، وفيها مشروع واحد بالتفصيل بدل قايمة طويلة. ' +
      'والجملة الأخيرة بتربطك بالوظيفة اللي قدامك.',
    criteria: [
      { key: 'structure', arabic: 'ماضي ثم حاضر ثم اللي عايزه، من غير ما ترجع لورا.' },
      { key: 'clarity', arabic: 'جمل قصيرة، ونطق واضح لأسماء التقنيات.' },
      { key: 'accuracy', arabic: 'التقنيات اللي ذكرتها فعلًا استخدمتها في مشاريعك.' },
      { key: 'length', arabic: 'دقيقة لدقيقة ونص، مش أكتر.' },
    ],
  },
  {
    id: 'project-one-minute',
    arabicTitle: 'اشرح مشروعك في دقيقة',
    prompt: 'Walk me through one of your projects in about one minute.',
    timeLimitSeconds: 75,
    modelAnswer:
      "Let me walk you through my inventory management system. Small shops track stock in spreadsheets and often run out of items without noticing, so I built a tool to fix that. " +
      'The back end is an ASP.NET Core Web API with Entity Framework Core and SQL Server, and the front end is Angular. ' +
      'Users sign in with JWT, add products, record sales, and get a warning when stock drops below a limit. ' +
      'The hardest part was keeping stock correct when two sales happen at the same time; I solved it with a database transaction and a concurrency token. ' +
      'I wrote unit and integration tests and deployed it, so you can try it live.',
    arabicNote:
      'بتبدأ بالمشكلة اللي المشروع بيحلها، مش بقايمة التقنيات. ' +
      'بعدها التقنيات في جملة واحدة، ثم أصعب حاجة قابلتك وحلّيتها إزاي، وده اللي المحاور عايز يسمعه. ' +
      'والنهاية بتفكّره إن فيه لينك شغال يقدر يجربه.',
    criteria: [
      { key: 'structure', arabic: 'المشكلة، ثم الحل، ثم أصعب جزء، ثم النتيجة.' },
      { key: 'clarity', arabic: 'المحاور يقدر يتخيل المشروع من غير ما يشوفه.' },
      { key: 'accuracy', arabic: 'الحل التقني اللي ذكرته صحيح وتقدر تشرحه لو اتسألت.' },
      { key: 'length', arabic: 'في حدود دقيقة؛ التفاصيل الزيادة سيبها للأسئلة اللي بعدها.' },
    ],
  },
  {
    id: 'bug-you-fixed',
    arabicTitle: 'احكِ عن bug صلّحته',
    prompt: 'Tell me about a bug you found and fixed. How did you find the cause?',
    timeLimitSeconds: 90,
    modelAnswer:
      'In my booking project, some users saw appointments one hour off, but only for part of the year. ' +
      'First I reproduced it: it only happened for dates after the daylight saving change. ' +
      'I checked the database and the times were stored correctly in UTC, so the problem was in the display. ' +
      'Using the browser debugger, I found that Angular was converting the date twice, once in my service and once in the date pipe. ' +
      'I removed the manual conversion, kept everything in UTC until the template, and added a unit test with a date after the change. ' +
      'Since then I always check where a value is converted before I change any code.',
    arabicNote:
      'الإجابة بتورّي طريقة تفكيرك: كرّرت المشكلة الأول، وضيّقت مكانها خطوة خطوة، وبعدين صلّحت. ' +
      'الاختبار اللي اتضاف بيقول إن الغلطة مش هترجع، والدرس في الآخر بيبين إنك اتعلمت حاجة.',
    criteria: [
      { key: 'structure', arabic: 'العَرَض، ثم إزاي لقيت السبب، ثم الحل، ثم اللي اتعلمته.' },
      { key: 'clarity', arabic: 'كل خطوة في جملة، ومن غير قفز للحل على طول.' },
      { key: 'accuracy', arabic: 'السبب والحل منطقيين تقنيًا ومتّسقين مع بعض.' },
      { key: 'length', arabic: 'دقيقة ونص بالكتير.' },
    ],
  },
  {
    id: 'why-this-role',
    arabicTitle: 'ليه عايز الوظيفة دي؟',
    prompt: 'Why do you want this role, and why our company?',
    timeLimitSeconds: 60,
    modelAnswer:
      'There are two reasons. First, the role is a close match to what I have been building: ASP.NET Core APIs, SQL Server and Angular, so I can contribute early instead of starting from zero. ' +
      'Second, I read that your team builds software for clinics, and I like products where a small improvement saves real people time every day. ' +
      'I also noticed in the job post that you do code reviews and pair programming. ' +
      "As a junior, that's exactly the environment where I learn fastest. " +
      'In return, I bring steady work, good questions, and projects that show I can finish what I start.',
    arabicNote:
      'الإجابة فيها سببين واضحين متربطين بالوظيفة نفسها، مش كلام عام زي «شركة كبيرة». ' +
      'فيها حاجة محددة عن الشركة بتبين إنك قريت عنها، وبتختم باللي إنت هتضيفه، مش اللي إنت عايزه بس.',
    criteria: [
      { key: 'structure', arabic: 'سببين مرقّمين، ثم إنت هتضيف إيه.' },
      { key: 'clarity', arabic: 'من غير جمل محفوظة عامة تنفع لأي شركة.' },
      { key: 'accuracy', arabic: 'المعلومة عن الشركة والوظيفة صحيحة ومن إعلانها فعلًا.' },
      { key: 'length', arabic: 'دقيقة واحدة تكفي.' },
    ],
  },
  {
    id: 'teammate-disagreement',
    arabicTitle: 'اختلفت مع زميل في الفريق',
    prompt: 'Describe a time you disagreed with a teammate. What happened?',
    timeLimitSeconds: 90,
    modelAnswer:
      'In a team project at a bootcamp, a teammate wanted to put all the business logic inside the controllers to finish faster. ' +
      'I thought it would make testing very hard later. ' +
      'Instead of arguing in the group chat, I asked for a short call and listened to his reasons first: he was worried about the deadline. ' +
      'Then I suggested a middle way: we would move only the order logic into a service and write tests for it, and leave the simple endpoints as they were. ' +
      'We tried it on one feature, it took less than an hour, and he agreed to keep the pattern. ' +
      'I learned to understand the worry behind an opinion before I push mine.',
    arabicNote:
      'الإجابة مش بتقول إن الزميل كان غلطان، بتقول إنك سمعته الأول وفهمت قلقه. ' +
      'فيها حل وسط اتجرّب على حاجة صغيرة، ونتيجة واضحة، ودرس عن الشغل مع الناس. ' +
      'ده اللي المحاور بيدور عليه في السؤال ده: إزاي بتتعامل، مش مين كسب.',
    criteria: [
      { key: 'structure', arabic: 'الموقف، ثم اللي عملته، ثم النتيجة، ثم الدرس.' },
      { key: 'clarity', arabic: 'نبرة هادية ومحترمة للزميل من غير لوم.' },
      { key: 'accuracy', arabic: 'السبب التقني للاختلاف مقنع ومفهوم.' },
      { key: 'length', arabic: 'دقيقة ونص بالكتير.' },
    ],
  },
  {
    id: 'non-technical-concept',
    arabicTitle: 'اشرح مفهوم تقني لحد مش تقني',
    prompt: 'Explain what an API is to someone who is not technical.',
    timeLimitSeconds: 60,
    modelAnswer:
      'Think of a restaurant. You sit at the table and you want food, but you do not go into the kitchen yourself. ' +
      'Instead, a waiter takes your order, brings it to the kitchen, and comes back with your meal. ' +
      'An API is that waiter for software. ' +
      'The mobile app is the customer, the database and the business rules are the kitchen, and the API carries requests in and answers out. ' +
      'This keeps the kitchen safe, because customers can only order what is on the menu. ' +
      'So when a weather app shows you tomorrow\'s forecast, it asked a weather API, and the API returned the answer.',
    arabicNote:
      'التشبيه بالمطعم بيخلي الفكرة واضحة من غير ولا مصطلح تقني في الأول. ' +
      'بعدها بتربط كل جزء في التشبيه بالحاجة الحقيقية، وتختم بمثال من حياة الشخص اليومية. ' +
      'المحاور هنا بيختبر قدرتك تتكلم مع عميل أو مدير مش مبرمج.',
    criteria: [
      { key: 'structure', arabic: 'تشبيه، ثم ربط التشبيه بالحقيقة، ثم مثال يومي.' },
      { key: 'clarity', arabic: 'مفيش مصطلحات من غير شرح.' },
      { key: 'accuracy', arabic: 'التشبيه مش بيقول حاجة غلط عن الـ API.' },
      { key: 'length', arabic: 'أقل من دقيقة.' },
    ],
  },
  {
    id: 'when-stuck',
    arabicTitle: 'عملت إيه لما وقفت في مشكلة؟',
    prompt: 'Tell me about a time you got stuck. What did you do?',
    timeLimitSeconds: 75,
    modelAnswer:
      'While building authentication for my project, my Angular app kept getting a 401 error even though the login worked. ' +
      'I gave myself a time box of one hour to solve it alone. ' +
      'I read the error carefully, checked the request in the browser network tab, and saw that the token was not being sent. ' +
      'I still could not find why, so I wrote a short question with the code and what I had tried, and asked in a developer community. ' +
      'Someone pointed out that my HTTP interceptor was not registered. ' +
      'Now I time-box problems and ask clear questions earlier, instead of losing a whole day.',
    arabicNote:
      'الإجابة بتبين إنك بتحاول لوحدك الأول بخطوات منطقية، بس مش بتعاند. ' +
      'فكرة الوقت المحدد قبل ما تسأل، والسؤال المكتوب كويس، هي اللي الفرق بتحبها في المبتدئ.',
    criteria: [
      { key: 'structure', arabic: 'المشكلة، ثم اللي جربته لوحدك، ثم مين ساعدك، ثم الدرس.' },
      { key: 'clarity', arabic: 'خطوات التحقيق مفهومة ومرتبة.' },
      { key: 'accuracy', arabic: 'السبب والأداة اللي استخدمتها في التحقيق منطقيين.' },
      { key: 'length', arabic: 'حوالي دقيقة.' },
    ],
  },
  {
    id: 'two-years',
    arabicTitle: 'شايف نفسك فين بعد سنتين؟',
    prompt: 'Where do you see yourself in two years?',
    timeLimitSeconds: 60,
    modelAnswer:
      'In two years I want to be a developer the team can trust with a full feature, from the database to the user interface, without someone checking every step. ' +
      'Technically, I want to be strong in ASP.NET Core and SQL performance, and comfortable with cloud deployment and automated testing. ' +
      'I would also like to start reviewing code for newer developers, the way others will review mine at the beginning. ' +
      'I think this role is a good place for that growth, because the product is real and the team is experienced. ' +
      'My plan is simple: learn fast in the first year and take ownership in the second.',
    arabicNote:
      'الإجابة طموحة بس واقعية لمبتدئ، ومربوطة بالشركة نفسها مش بمكان تاني. ' +
      'فيها أهداف تقنية محددة وهدف عن الشغل مع الفريق، ومفيهاش «عايز أبقى مدير» اللي ممكن تقلق المحاور.',
    criteria: [
      { key: 'structure', arabic: 'هدف عام، ثم أهداف تقنية، ثم علاقتها بالوظيفة.' },
      { key: 'clarity', arabic: 'أهداف تتقاس، مش كلام عام.' },
      { key: 'accuracy', arabic: 'المهارات اللي ذكرتها مناسبة لنوع الوظيفة.' },
      { key: 'length', arabic: 'دقيقة واحدة.' },
    ],
  },
  {
    id: 'questions-for-us',
    arabicTitle: 'عندك أسئلة لينا؟',
    prompt: 'We are almost done. Do you have any questions for us?',
    timeLimitSeconds: 60,
    modelAnswer:
      'Yes, thank you, I have three short questions. ' +
      'First, what would a typical first month look like for a junior developer on this team, and what would success look like by the end of it? ' +
      'Second, how does the team review code? For example, does every pull request get a review, and how long does it usually take? ' +
      'Third, what is the biggest technical challenge the team is working on right now? ' +
      'I am asking because I want to understand how I can be useful quickly, and how I will learn here. ' +
      'And finally, what are the next steps in the process?',
    arabicNote:
      'إنك تقول «لا مفيش» بيبان إنك مش مهتم، فالأسئلة هنا جزء من التقييم. ' +
      'الأسئلة دي بتسأل عن الشغل والتعلّم مش عن المرتب والإجازات، وبتختم بسؤال عن الخطوات الجاية عشان تعرف تتابع.',
    criteria: [
      { key: 'structure', arabic: 'سؤالين أو تلاتة مرقّمين، وسؤال عن الخطوة الجاية في الآخر.' },
      { key: 'clarity', arabic: 'كل سؤال قصير وواضح.' },
      { key: 'accuracy', arabic: 'الأسئلة مناسبة للشركة ومش إجابتها موجودة في الإعلان.' },
      { key: 'length', arabic: 'أقل من دقيقة.' },
    ],
  },
];
