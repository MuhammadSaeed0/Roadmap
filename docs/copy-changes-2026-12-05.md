# Copy changes, 2026-12-05 (plural forms and Egyptian Arabic pass)

Every string in `frontend/src/app/core/i18n/ar.ts` and `en.ts` that changed in this pass. A count written `{n|…}` now
comes out in the right form for the number (see `interpolate` in `core/i18n/i18n.service.ts`): in Arabic one and two
are written out («موضوع واحد»، «موضوعين») and adjectives agree; in English 1 takes the singular.

| Lang | Key | Before | After |
|---|---|---|---|
| ar | `common.minutes` | {n\|دقيقة\|دقائق\|دقيقة} | {n\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة} |
| ar | `common.hours` | {n\|ساعة\|ساعات\|ساعة} | {n\|ساعة واحدة\|ساعتين\|ساعات\|ساعة\|ساعة} |
| ar | `placement.intro` | سؤالان من كل مرحلة من أول {phases\|مرحلة\|مراحل\|مرحلة}، سؤال واحد في كل مرة. يستغرق حوالي 10 دقائق. | سؤالان من كل مرحلة من أول {phases\|مرحلة واحدة\|مرحلتين\|مراحل\|مرحلة\|مرحلة}، سؤال واحد في كل مرة. يستغرق حوالي 10 دقائق. |
| ar | `placement.topics` | عدد المواضيع: {n} | {n\|موضوع واحد\|موضوعين\|مواضيع\|موضوعًا\|موضوع} |
| ar | `reasons.unlocks` | إنهاؤه يفتح مواضيع أخرى (العدد: {count}). | لما تخلّصه هيفتحلك {count\|موضوع واحد جديد\|موضوعين جداد\|مواضيع جديدة\|موضوعًا جديدًا\|موضوع جديد}. |
| ar | `reasons.fitsTime` | يناسب الوقت المتاح لديك ({minutes\|دقيقة\|دقائق\|دقيقة}). | يناسب الوقت المتاح لديك ({minutes\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة}). |
| ar | `dashboard.completed` | أكملت {pct}% من خارطة طريقك. | خلّصت {pct}% من خارطة طريقك. |
| ar | `dashboard.remainingTime` | الوقت المتبقي التقديري | الوقت الباقي تقريبًا |
| ar | `dashboard.noPhase` | اكتملت كل المراحل | خلّصت كل المراحل |
| ar | `dashboard.continueLearning` | تابع التعلم | كمّل التعلّم |
| ar | `dashboard.whyThis` | لماذا هذا الموضوع؟ | ليه الموضوع ده؟ |
| ar | `dashboard.estimated` | الوقت التقديري | الوقت المتوقع |
| ar | `dashboard.startLearning` | ابدأ التعلم | ابدأ التعلّم |
| ar | `dashboard.allDone` | أنهيت كل المواضيع المتاحة. حان وقت صقل معرض أعمالك! | خلّصت كل المواضيع المتاحة. وقت إنك تظبط معرض أعمالك! |
| ar | `dashboard.todayPlan` | خطة التعلم لليوم | خطة النهارده |
| ar | `dashboard.planIntro` | كم لديك من الوقت اليوم؟ | معاك وقت قد إيه النهارده؟ |
| ar | `dashboard.planEmpty` | لم يتبقَّ شيء للتخطيط. | مفيش حاجة باقية تتخطط. |
| ar | `dashboard.projects` | تقدم المشاريع | تقدّمك في المشاريع |
| ar | `dashboard.skills` | نظرة على المهارات | مهاراتك باختصار |
| ar | `dashboard.recentActivity` | النشاط الأخير | آخر نشاط |
| ar | `dashboard.quickActions` | إجراءات سريعة | اختصارات |
| ar | `dashboard.resumeProject` | استئناف المشروع | كمّل المشروع |
| ar | `dashboard.reviewWeak` | راجع المواضيع الضعيفة | راجع المواضيع اللي إنت ضعيف فيها |
| ar | `dashboard.viewReadiness` | عرض الجاهزية المهنية | شوف جاهزيتك للشغل |
| ar | `dashboard.streak` | أيام متتالية: {n} | {n\|يوم واحد\|يومين\|أيام\|يومًا\|يوم} ورا بعض |
| ar | `dashboard.noStreak` | ابدأ سلسلة أيام متتالية اليوم | ابدأ النهارده وذاكر كل يوم |
| ar | `dashboard.weekMinutes` | هذا الأسبوع: {n\|دقيقة\|دقائق\|دقيقة} | الأسبوع ده: {n\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة} |
| ar | `dashboard.todayGoal` | {done} من {goal\|دقيقة\|دقائق\|دقيقة} اليوم | {done} من {goal\|دقيقة\|دقائق\|دقيقة} النهارده |
| ar | `dashboard.dueBanner` | لديك {n\|موضوع\|مواضيع\|موضوعًا} مستحقة للمراجعة اليوم. مراجعة قصيرة الآن تثبّتها. | عندك {n\|موضوع واحد محتاج مراجعة\|موضوعين محتاجين مراجعة\|مواضيع محتاجة مراجعة\|موضوعًا محتاجًا مراجعة\|موضوع محتاج مراجعة} النهارده. مراجعة قصيرة دلوقتي بتثبّتهم. |
| ar | `dashboard.reviewsDue` | مراجعات مستحقة: {n} | {n\|مراجعة واحدة مستحقة\|مراجعتين مستحقتين\|مراجعات مستحقة\|مراجعة مستحقة\|مراجعة مستحقة} |
| ar | `dashboard.noReviews` | لا توجد مراجعات مستحقة | مفيش مراجعات مستحقة |
| ar | `activity.studySession` | درست {minutes\|دقيقة\|دقائق\|دقيقة} | درست {minutes\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة} |
| ar | `roadmap.remaining` | متبقٍ {n\|دقيقة\|دقائق\|دقيقة} | متبقٍ {n\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة} |
| ar | `roadmap.projectCount` | المشاريع: {n} | {n\|مشروع واحد\|مشروعين\|مشاريع\|مشروعًا\|مشروع} |
| ar | `landing.metaDescription` | تعلّم البرمجة من الصفر لحد أول شغل مع خارطة طريق مجانية لـ ‎.NET و Angular بالعربي والإنجليزي: {phases\|مرحلة\|مراحل\|مرحلة} و{topics\|موضوع\|مواضيع\|موضوعًا}، و{exercises\|تمرين\|تمارين\|تمرينًا}، و{projects\|مشروع\|مشاريع\|مشروعًا}، و{interviews\|سؤال\|أسئلة\|سؤالًا} للمقابلات. | تعلّم البرمجة من الصفر لحد أول شغل مع خارطة طريق مجانية لـ ‎.NET و Angular بالعربي والإنجليزي: {phases\|مرحلة\|مراحل\|مرحلة} و{topics\|موضوع واحد\|موضوعين\|مواضيع\|موضوعًا\|موضوع}، و{exercises\|تمرين واحد\|تمرينين\|تمارين\|تمرينًا\|تمرين}، و{projects\|مشروع واحد\|مشروعين\|مشاريع\|مشروعًا\|مشروع}، و{interviews\|سؤال واحد\|سؤالين\|أسئلة\|سؤالًا\|سؤال} للمقابلات. |
| ar | `tracks.shared` | {n\|مرحلة\|مراحل\|مرحلة} مشتركة مع خارطة طريقك | {n\|مرحلة واحدة مشتركة\|مرحلتين مشتركتين\|مراحل مشتركة\|مرحلة مشتركة\|مرحلة مشتركة} مع خارطة طريقك |
| ar | `tracks.cardMeta` | {phases\|مرحلة\|مراحل\|مرحلة} · {topics\|موضوع\|مواضيع\|موضوعًا} | {phases\|مرحلة واحدة\|مرحلتين\|مراحل\|مرحلة\|مرحلة} · {topics\|موضوع واحد\|موضوعين\|مواضيع\|موضوعًا\|موضوع} |
| ar | `marketing.count` | {count\|صورة\|صور\|صورة} | {count\|صورة واحدة\|صورتين\|صور\|صورة\|صورة} |
| ar | `glossary.count` | عدد المصطلحات: {n} | {n\|مصطلح واحد\|مصطلحين\|مصطلحات\|مصطلحًا\|مصطلح} |
| ar | `publicRoadmap.tabTitle` | خارطة طريق ‎.NET و Angular: {phases\|مرحلة\|مراحل\|مرحلة} من الصفر لأول شغل | خارطة طريق ‎.NET و Angular: {phases\|مرحلة واحدة\|مرحلتين\|مراحل\|مرحلة\|مرحلة} من الصفر لأول شغل |
| ar | `publicRoadmap.metaDescription` | شوف خارطة الطريق كاملة قبل ما تسجّل: {phases\|مرحلة\|مراحل\|مرحلة} و{topics\|موضوع\|مواضيع\|موضوعًا} لتصبح مطوّر ‎.NET و Angular، مع الساعات المتوقعة والأدوات اللي هتستخدمها في كل مرحلة. مجانًا بالعربي والإنجليزي. | شوف خارطة الطريق كاملة قبل ما تسجّل: {phases\|مرحلة واحدة\|مرحلتين\|مراحل\|مرحلة\|مرحلة} و{topics\|موضوع واحد\|موضوعين\|مواضيع\|موضوعًا\|موضوع} لتصبح مطوّر ‎.NET و Angular، مع الساعات المتوقعة والأدوات اللي هتستخدمها في كل مرحلة. مجانًا بالعربي والإنجليزي. |
| ar | `publicRoadmap.phases` | {n\|مرحلة\|مراحل\|مرحلة} | {n\|مرحلة واحدة\|مرحلتين\|مراحل\|مرحلة\|مرحلة} |
| ar | `publicRoadmap.topics` | {n\|موضوع\|مواضيع\|موضوعًا} | {n\|موضوع واحد\|موضوعين\|مواضيع\|موضوعًا\|موضوع} |
| ar | `publicRoadmap.hours` | حوالي {n\|ساعة\|ساعات\|ساعة} | حوالي {n\|ساعة واحدة\|ساعتين\|ساعات\|ساعة\|ساعة} |
| ar | `preRoadmap.fieldCount` | {n\|مجال\|مجالات\|مجالًا} | {n\|مجال واحد\|مجالين\|مجالات\|مجالًا\|مجال} |
| ar | `guides.hours` | حوالي {n\|ساعة\|ساعات\|ساعة} | حوالي {n\|ساعة واحدة\|ساعتين\|ساعات\|ساعة\|ساعة} |
| ar | `guides.steps` | {n\|خطوة\|خطوات\|خطوة} | {n\|خطوة واحدة\|خطوتين\|خطوات\|خطوة\|خطوة} |
| ar | `guides.showing` | {n\|مشروع\|مشاريع\|مشروعًا} | {n\|مشروع واحد\|مشروعين\|مشاريع\|مشروعًا\|مشروع} |
| ar | `topic.totalStudied` | إجمالي الدراسة {minutes\|دقيقة\|دقائق\|دقيقة} | إجمالي الدراسة {minutes\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة} |
| ar | `topic.minutes` | {n\|دقيقة\|دقائق\|دقيقة} | {n\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة} |
| ar | `topic.allQuestions` | عرض كل الأسئلة ({n}) | اعرض كل الأسئلة ({n\|سؤال واحد\|سؤالين\|أسئلة\|سؤالًا\|سؤال}) |
| ar | `mock.minutes` | {n\|دقيقة\|دقائق\|دقيقة} | {n\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة} |
| ar | `mock.weakCount` | {n\|سؤال\|أسئلة\|سؤالًا} | {n\|سؤال واحد\|سؤالين\|أسئلة\|سؤالًا\|سؤال} |
| ar | `interviews.practiced` | مرات التدريب: {n} | اتدربت {n\|مرة واحدة\|مرتين\|مرات\|مرة\|مرة} |
| ar | `interviews.count` | {n\|سؤال\|أسئلة\|سؤالًا} | {n\|سؤال واحد\|سؤالين\|أسئلة\|سؤالًا\|سؤال} |
| ar | `resources.count` | {n\|مصدر\|مصادر\|مصدرًا} | {n\|مصدر واحد\|مصدرين\|مصادر\|مصدرًا\|مصدر} |
| ar | `sessions.total` | {n\|جلسة\|جلسات\|جلسة} | {n\|جلسة واحدة\|جلستين\|جلسات\|جلسة\|جلسة} |
| ar | `weekly.vsLast` | الأسبوع الماضي: {n\|دقيقة\|دقائق\|دقيقة} | الأسبوع الماضي: {n\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة} |
| ar | `codes.studyMore` | استهدف {goal\|دقيقة\|دقائق\|دقيقة} الأسبوع القادم (درست {minutes\|دقيقة\|دقائق\|دقيقة}). | استهدف {goal\|دقيقة\|دقائق\|دقيقة} الأسبوع القادم (درست {minutes\|دقيقة واحدة\|دقيقتين\|دقائق\|دقيقة\|دقيقة}). |
| ar | `review.ruleText` | الثقة {c} ← المراجعة القادمة بعد {d\|يوم\|أيام\|يومًا} | الثقة {c} ← المراجعة القادمة بعد {d\|يوم واحد\|يومين\|أيام\|يومًا\|يوم} |
| ar | `review.overdue` | متأخرة: {n\|يوم\|أيام\|يومًا} | متأخرة: {n\|يوم واحد\|يومين\|أيام\|يومًا\|يوم} |
| ar | `quickReview.saved` | {title}: المراجعة القادمة بعد {days\|يوم\|أيام\|يومًا} | {title}: المراجعة القادمة بعد {days\|يوم واحد\|يومين\|أيام\|يومًا\|يوم} |
| ar | `achievements.topicsDone` | مواضيع مكتملة: {count} | {count\|موضوع واحد مكتمل\|موضوعين مكتملين\|مواضيع مكتملة\|موضوعًا مكتملًا\|موضوع مكتمل} |
| ar | `achievements.exercisesDone` | تمارين مكتملة: {count} | {count\|تمرين واحد مكتمل\|تمرينين مكتملين\|تمارين مكتملة\|تمرينًا مكتملًا\|تمرين مكتمل} |
| ar | `achievements.studyHours` | ساعات الدراسة: {hours} | {hours\|ساعة مذاكرة واحدة\|ساعتين مذاكرة\|ساعات مذاكرة\|ساعة مذاكرة\|ساعة مذاكرة} |
| ar | `devLevel.xpLine` | {xp\|نقطة\|نقاط\|نقطة} خبرة | {xp\|نقطة واحدة\|نقطتين\|نقاط\|نقطة\|نقطة} خبرة |
| ar | `devLevel.fromXp` | من {xp\|نقطة\|نقاط\|نقطة} | من {xp\|نقطة واحدة\|نقطتين\|نقاط\|نقطة\|نقطة} |
| ar | `devLevel.verifiedXp` | {xp\|نقطة\|نقاط\|نقطة} موثّقة أو بدليل | {xp\|نقطة واحدة موثّقة\|نقطتين موثّقتين\|نقاط موثّقة\|نقطة موثّقة\|نقطة موثّقة} أو بدليل |
| ar | `devLevel.selfReportedXp` | {xp\|نقطة\|نقاط\|نقطة} بتقييم ذاتي | {xp\|نقطة واحدة\|نقطتين\|نقاط\|نقطة\|نقطة} بتقييمك إنت |
| ar | `devLevel.accuracyOf` | {pct}٪ من {n\|إجابة\|إجابات\|إجابة} | {pct}٪ من {n\|إجابة واحدة\|إجابتين\|إجابات\|إجابة\|إجابة} |
| ar | `actions.finishProject` | أنهِ مشروع «{title}» (بقيت {amount\|مهمة\|مهام\|مهمة}) | أنهِ مشروع «{title}» (بقيت {amount\|مهمة واحدة\|مهمتين\|مهام\|مهمة\|مهمة}) |
| ar | `actions.earnXp` | اكسب {amount\|نقطة\|نقاط\|نقطة} إضافية | اكسب {amount\|نقطة واحدة زيادة\|نقطتين زيادة\|نقاط زيادة\|نقطة زيادة\|نقطة زيادة} |
| ar | `paths.topics` | {n\|موضوع\|مواضيع\|موضوعًا} | {n\|موضوع واحد\|موضوعين\|مواضيع\|موضوعًا\|موضوع} |
| en | `quiz.answerAll` | Answer all {total} questions to submit. | Answer all {total\|question\|questions} to submit. |
| en | `placement.intro` | Two questions from each of the first {phases} phases, one at a time. It takes about 10 minutes. | Two questions from each of the first {phases\|phase\|phases}, one at a time. It takes about 10 minutes. |
| en | `validation.nameShort` | Enter at least {min} characters. | Enter at least {min\|character\|characters}. |
| en | `validation.maxLength` | Use at most {max} characters. | Use at most {max\|character\|characters}. |
| en | `reasons.unlocks` | Finishing it unlocks {count} other topics. | Finishing it unlocks {count\|other topic\|other topics}. |
| en | `dashboard.dueBanner` | {n} topics are due for review today. A short review now keeps them fresh. | {n\|topic is\|topics are} due for review today. A short review now keeps them fresh. |
| en | `dashboard.reviewsDue` | {n} reviews due | {n\|review\|reviews} due |
| en | `roadmap.topicsDone` | {done} of {total} topics | {done} of {total\|topic\|topics} |
| en | `roadmap.projectCount` | {n} projects | {n\|project\|projects} |
| en | `landing.metaDescription` | Learn to code from zero to your first developer job with a free .NET and Angular roadmap in English and Arabic: {phases} phases, {topics} topics, {exercises} exercises, {projects} projects and {interviews} interview questions. | Learn to code from zero to your first developer job with a free .NET and Angular roadmap in English and Arabic: {phases\|phase\|phases}, {topics\|topic\|topics}, {exercises\|exercise\|exercises}, {projects\|project\|projects} and {interviews} interview questions. |
| en | `tracks.shared` | {n} phases shared with your roadmap | {n\|phase\|phases} shared with your roadmap |
| en | `tracks.done` | {done} of {total} topics done | {done} of {total\|topic\|topics} done |
| en | `tracks.cardMeta` | {phases} phases · {topics} topics | {phases\|phase\|phases} · {topics\|topic\|topics} |
| en | `marketing.characters` | {count} characters | {count\|character\|characters} |
| en | `marketing.count` | {count} images | {count\|image\|images} |
| en | `glossary.count` | {n} terms | {n\|term\|terms} |
| en | `glossary.inLetter` | {n} terms under “{letter}” · {total} in all | {n\|term\|terms} under “{letter}” · {total} in all |
| en | `glossary.results` | {n} terms match, in every letter | {n\|term matches\|terms match}, in every letter |
| en | `publicRoadmap.tabTitle` | The .NET and Angular roadmap: {phases} phases from zero to your first job | The .NET and Angular roadmap: {phases\|phase\|phases} from zero to your first job |
| en | `publicRoadmap.metaDescription` | See the whole roadmap before you sign up: {phases} phases and {topics} topics to become a .NET and Angular developer, with estimated hours and the tools you use in each phase. Free, in English and Arabic. | See the whole roadmap before you sign up: {phases\|phase\|phases} and {topics\|topic\|topics} to become a .NET and Angular developer, with estimated hours and the tools you use in each phase. Free, in English and Arabic. |
| en | `publicRoadmap.phases` | {n} phases | {n\|phase\|phases} |
| en | `publicRoadmap.topics` | {n} topics | {n\|topic\|topics} |
| en | `publicRoadmap.hours` | ~{n} hours | ~{n\|hour\|hours} |
| en | `preRoadmap.fieldCount` | {n} fields | {n\|field\|fields} |
| en | `guides.steps` | {n} steps | {n\|step\|steps} |
| en | `guides.progress` | {done} of {total} steps | {done} of {total\|step\|steps} |
| en | `guides.showing` | {n} projects | {n\|project\|projects} |
| en | `topic.tasks` | {n} tasks | {n\|task\|tasks} |
| en | `topic.showSessions` | Show {n} sessions | Show {n\|session\|sessions} |
| en | `topic.allQuestions` | Show all {n} questions | Show all {n\|question\|questions} |
| en | `projects.tasks` | {done} of {total} tasks | {done} of {total\|task\|tasks} |
| en | `practice.showing` | Showing {n} of {total} exercises | Showing {n} of {total\|exercise\|exercises} |
| en | `mock.weakCount` | {n} questions | {n\|question\|questions} |
| en | `interviews.count` | {n} questions | {n\|question\|questions} |
| en | `resources.count` | {n} resources | {n\|resource\|resources} |
| en | `sessions.total` | {n} sessions | {n\|session\|sessions} |
| en | `review.ruleText` | Confidence {c} → next review in {d} days | Confidence {c} → next review in {d\|day\|days} |
| en | `review.overdue` | {n} days overdue | {n\|day\|days} overdue |
| en | `quickReview.startHint` | Flashcards for the {n} topics due now, a few cards each | Flashcards for the {n\|topic\|topics} due now, a few cards each |
| en | `quickReview.saved` | {title}: next review in {days} days | {title}: next review in {days\|day\|days} |
| en | `achievements.topicsDone` | {count} topics completed | {count\|topic\|topics} completed |
| en | `achievements.exercisesDone` | {count} exercises completed | {count\|exercise\|exercises} completed |
| en | `achievements.studyHours` | {hours} hours of study | {hours\|hour\|hours} of study |
| en | `devLevel.accuracyOf` | {pct}% of {n} answers | {pct}% of {n\|answer\|answers} |
| en | `actions.finishProject` | Finish the project “{title}” ({amount} tasks left) | Finish the project “{title}” ({amount\|task\|tasks} left) |
| en | `paths.topics` | {n} topics | {n\|topic\|topics} |
