// TypeScript mirrors of the API's C# DTOs (JSON is camelCase, enums are strings).
// Every translatable field arrives as an En/Ar pair; the `loc` pipe picks one.

export type SkillArea =
  | 'CSharp' | 'AspNetCore' | 'EfCore' | 'SqlServer' | 'TypeScript'
  | 'Angular' | 'FullStack' | 'Testing' | 'Git' | 'Professional' | 'DevOps' | 'AI' | 'Kotlin' | 'Android';
export type TopicPriority = 'Core' | 'Important' | 'Optional';
export type TopicStatus = 'NotStarted' | 'InProgress' | 'Completed' | 'Skipped';
export type KnowledgeLevel = 'Unassessed' | 'AlreadyKnow' | 'NeedReview' | 'NeedToLearn';
export type ProjectTaskStatus = 'NotStarted' | 'InProgress' | 'Completed' | 'Blocked';
export type TaskPriority = 'High' | 'Medium' | 'Low';
export type ResourceType = 'Documentation' | 'Tutorial' | 'Course' | 'Video' | 'Article' | 'Reference' | 'Tool';
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
export type VerificationStatus = 'Unverified' | 'Verified' | 'Broken';
export type ExerciseType = 'Coding' | 'Debugging' | 'Scenario' | 'CodeReview' | 'Conceptual' | 'Practical' | 'MiniProject' | 'FullStack' | 'Challenge' | 'CodeReading';
/** Where an exercise's code runs. Everything runs in the learner's browser. */
export type ExerciseRunner = 'None' | 'CSharp' | 'Sql' | 'JavaScript' | 'TypeScript' | 'Web' | 'Angular' | 'Python';
export type WorkspaceKind = 'CSharp' | 'Sql' | 'JavaScript' | 'TypeScript' | 'Web' | 'Angular' | 'Python';
export type VideoLanguage = 'English' | 'Arabic';
export type PracticeStatus = 'NotStarted' | 'Attempted' | 'Completed';
export type InterviewCategory =
  | 'CSharp' | 'DotNet' | 'AspNetCore' | 'EfCore' | 'SqlServer' | 'TypeScript'
  | 'Angular' | 'RestApi' | 'Testing' | 'Git' | 'FullStackDesign'
  | 'DataStructures' | 'Algorithms' | 'ObjectOrientedDesign' | 'SystemDesign' | 'Concurrency' | 'Behavioral' | 'DevOps'
  | 'Kotlin' | 'Android' | 'Compose' | 'ProblemSolving';
export type InterviewRating = 'NeedReview' | 'Partial' | 'Confident';
export type DayOfWeek = 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';

export const SKILLS: SkillArea[] = ['CSharp', 'AspNetCore', 'EfCore', 'SqlServer', 'TypeScript', 'Angular', 'FullStack', 'Testing', 'Git', 'DevOps', 'AI', 'Kotlin', 'Android', 'Professional'];
/**
 * Skills left out of the skill filters on /resources and /project-library: the site teaches .NET and Angular, and
 * these have no library projects. Only the filter menus hide them; their data stays in the database.
 * To bring a filter back, remove its name from this list.
 */
export const HIDDEN_FILTER_SKILLS: readonly SkillArea[] = ['AI', 'Kotlin', 'Android'];
/** The skills offered in the skill filters on /resources and /project-library. */
export const FILTER_SKILLS: SkillArea[] = SKILLS.filter(s => !HIDDEN_FILTER_SKILLS.includes(s));
export const INTERVIEW_CATEGORIES: InterviewCategory[] = ['CSharp', 'DotNet', 'AspNetCore', 'EfCore', 'SqlServer', 'TypeScript', 'Angular', 'RestApi', 'Testing', 'Git', 'FullStackDesign',
  'DataStructures', 'Algorithms', 'ProblemSolving', 'ObjectOrientedDesign', 'SystemDesign', 'Concurrency', 'Behavioral', 'DevOps',
  'Kotlin', 'Android', 'Compose'];
/** The usual order of the kinds; /practice shows only the kinds the data has (and any new kind after these). */
export const EXERCISE_TYPES: ExerciseType[] = ['Conceptual', 'Coding', 'Debugging', 'CodeReading', 'Practical', 'MiniProject', 'FullStack', 'Challenge', 'Scenario', 'CodeReview'];
export const DIFFICULTIES: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];

export interface PagedResult<T> { items: T[]; page: number; pageSize: number; totalCount: number; totalPages: number; }

export interface TopicRef { id: number; slug: string; titleEn: string; titleAr: string; skill: SkillArea; status: TopicStatus; }
export interface PhaseRef { id: number; slug: string; order: number; titleEn: string; titleAr: string; }

export interface TopicSummary {
  id: number; slug: string; phaseId: number; order: number; skill: SkillArea; priority: TopicPriority;
  estimatedMinutes: number; titleEn: string; titleAr: string; summaryEn: string; summaryAr: string;
  status: TopicStatus; knowledge: KnowledgeLevel; confidence: number | null; inReview: boolean; prerequisitesMet: boolean;
}

export interface ProjectBrief { id: number; slug: string; titleEn: string; titleAr: string; techStack: string; percent: number; }

export interface Phase {
  id: number; slug: string; order: number; titleEn: string; titleAr: string; descriptionEn: string; descriptionAr: string;
  topicCount: number; doneCount: number; percent: number; remainingMinutes: number;
  topics: TopicSummary[]; projects: ProjectBrief[];
  /** Library projects that practise this phase (each project sits in the latest phase among its topics). */
  guidedProjects: GuidedProjectRef[];
  /** The phase's number in the learner's roadmap ("Phase 3"); order is its place in the whole catalog. */
  position: number;
  /** Slugs of the other roadmaps that hold this phase: progress here counts in them too. */
  sharedWith: string[];
  /** Can wait until after the first job (labelled «بعد أول شغل»); still fully open. */
  afterFirstJob?: boolean;
  /** The phase's minutes split into reading, practice, project work and review (they add up to the topics' minutes). */
  time?: PhaseTime;
}
/** Minutes of a phase by kind of work, computed by the API from the topic data. */
export interface PhaseTime { reading: number; practice: number; project: number; review: number; }
export interface Roadmap { phases: Phase[]; currentPhaseId: number | null; trackSlug: string | null; }
/** GET /tracks: a roadmap card. doneTopics and sharedPhases are the signed-in learner's (0 for visitors). */
export interface Track {
  slug: string; order: number; titleEn: string; titleAr: string; summaryEn: string; summaryAr: string;
  outcomeEn: string; outcomeAr: string; technologies: string[]; icon: string; isDraft: boolean;
  phaseCount: number; topicCount: number; minutes: number; doneTopics: number; sharedPhases: number;
  /** The roadmap's phases in its own order: Phase N of this roadmap is phaseIds[N - 1]. */
  phaseIds: number[];
}
/** chosenSlug is null until the learner picks a roadmap (new accounts); activeSlug is what they see meanwhile. */
export interface Tracks { tracks: Track[]; activeSlug: string | null; chosenSlug: string | null; }
/** GET /catalog: the roadmap's names and ids for public pages. */
export interface Catalog {
  phases: { id: number; slug: string; order: number; titleEn: string; titleAr: string; afterFirstJob?: boolean; time?: PhaseTime; topics: { id: number; slug: string; titleEn: string; titleAr: string; estimatedMinutes?: number }[] }[];
  paths: { id: number; slug: string; nameEn: string; nameAr: string }[];
}
/** GET /glossary: a term in both languages and the topic that explains it. */
export interface GlossaryTerm {
  term: string; arabic: string; shortEn: string; shortAr: string;
  topicId: number; topicSlug: string; topicTitleEn: string; topicTitleAr: string;
}

export interface Resource {
  id: number; key: string; titleEn: string; titleAr: string | null; url: string; sourceName: string;
  type: ResourceType; difficulty: Difficulty; isFree: boolean; verificationStatus: VerificationStatus;
  lastVerifiedAt: string | null; lastStatusCode: number | null; topics: TopicRef[];
  /** The phase of its earliest roadmap topic; null when the resource isn't linked to a topic. */
  phase?: PhaseRef | null;
}

export interface StudySession {
  id: number; topicId: number | null; topicTitleEn: string | null; topicTitleAr: string | null;
  projectTaskId: number | null; taskTitleEn: string | null; taskTitleAr: string | null;
  plannedMinutes: number | null; actualMinutes: number; sessionDate: string; note: string | null; createdAt: string;
}

export interface ReviewState { intervalDays: number; nextReviewOn: string; lastReviewedOn: string | null; reviewCount: number; isDue: boolean; }

export interface TopicDetail {
  id: number; slug: string; phase: PhaseRef; order: number; skill: SkillArea; priority: TopicPriority; estimatedMinutes: number;
  titleEn: string; titleAr: string; summaryEn: string; summaryAr: string; whyEn: string; whyAr: string;
  howEn: string; howAr: string; exampleEn: string; exampleAr: string; codeSample: string | null; codeLanguage: string | null;
  practiceTaskEn: string; practiceTaskAr: string; challengeEn: string; challengeAr: string;
  status: TopicStatus; knowledge: KnowledgeLevel; confidence: number | null; completedAt: string | null;
  prerequisitesMet: boolean; prerequisites: TopicRef[]; unlocks: TopicRef[]; previous: TopicRef | null; next: TopicRef | null;
  resources: Resource[];
  projects: { projectId: number; slug: string; titleEn: string; titleAr: string; taskCount: number }[];
  interviewQuestions: { id: number; questionEn: string; questionAr: string; difficulty: Difficulty; rating: InterviewRating | null }[];
  exercises: { id: number; type: ExerciseType; titleEn: string; titleAr: string; difficulty: Difficulty; status: PracticeStatus }[];
  sessions: StudySession[]; totalMinutesStudied: number; noteCount: number; review: ReviewState | null;
  objectivesEn: string[]; objectivesAr: string[]; difficulty: Difficulty | null; demand: TopicDemand[];
  guidedProjects: GuidedProjectRef[];
  /** Completing needs a passed quiz (75%); quizPassed says whether the learner has one. */
  requiresQuizPass?: boolean; quizPassed?: boolean;
  /** The topic has a «Deeper layer» (GET /topics/{id}/deeper), shown collapsed under its lessons. */
  hasDeepLayer?: boolean;
}

/** How often a technology taught by a topic appeared in the job postings of the latest market research run. */
export interface TopicDemand {
  technology: string; postings: number; required: number; share: number; totalPostings: number;
  run: string; periodFrom: string; periodTo: string;
}

export interface TopicProgressUpdate { status: TopicStatus; knowledge: KnowledgeLevel; confidence: number | null; }

export interface Reason { code: string; params: Record<string, string> | null; }
export interface Recommendation { topic: TopicSummary; phase: PhaseRef; score: number; reasons: Reason[]; }

export type PlanKind = 'learn' | 'practice' | 'exercise' | 'challenge' | 'review' | 'project' | 'interview';
export interface StudyPlanItem {
  kind: PlanKind; minutes: number; titleEn: string; titleAr: string;
  topicId: number | null; exerciseId: number | null; projectId: number | null; projectTaskId: number | null;
  interviewCategory: InterviewCategory | null;
}
export interface StudyPlan { minutes: number; items: StudyPlanItem[]; }

export interface ProjectSummary {
  id: number; slug: string; order: number; titleEn: string; titleAr: string; summaryEn: string; summaryAr: string;
  techStack: string; startAfterPhase: PhaseRef; totalTasks: number; completedTasks: number; inProgressTasks: number;
  blockedTasks: number; percent: number; status: 'notStarted' | 'active' | 'completed';
  currentMilestoneEn: string | null; currentMilestoneAr: string | null;
  changeRequestsUnlocked: number; changeRequestsDone: number; portfolioDone: number; portfolioTotal: number;
  /** Another learner finished a code review of this project for me. */
  isReviewed?: boolean;
}

export interface ProjectTask {
  id: number; key: string; milestoneId: number; order: number; titleEn: string; titleAr: string;
  descriptionEn: string; descriptionAr: string; criteriaEn: string[]; criteriaAr: string[];
  estimatedMinutes: number; priority: TaskPriority; isChangeRequest: boolean; unlockAtPercent: number; isLocked: boolean;
  status: ProjectTaskStatus; blockedReason: string | null; completedAt: string | null; topics: TopicRef[];
}
export interface Milestone {
  id: number; order: number; titleEn: string; titleAr: string; descriptionEn: string; descriptionAr: string;
  totalTasks: number; completedTasks: number; tasks: ProjectTask[];
}
export interface PortfolioItem { id: number; key: string; titleEn: string; titleAr: string; descriptionEn: string; descriptionAr: string; isDone: boolean; }
export interface ProjectDetail {
  summary: ProjectSummary; requirementsEn: string[]; requirementsAr: string[]; repositoryUrl: string | null;
  milestones: Milestone[]; changeRequests: ProjectTask[]; portfolio: PortfolioItem[]; noteCount: number;
  /** Library projects that practise this project's topics, closest first. */
  guidedProjects: GuidedProjectRef[];
  /** The live link, its last check and the /showcase opt-in. */
  links?: ProjectLinks | null;
}
export type LiveStatus = 'up' | 'down' | 'unknown';
/** One row per learner and project: repository + live link (HEAD-checked) + the /showcase opt-in. */
export interface ProjectLinks {
  repositoryUrl: string | null; liveUrl: string | null; liveStatus: LiveStatus; liveCheckedAt: string | null; showInShowcase: boolean;
}
/** A card on /showcase. Only the learner's first name. */
export interface ShowcaseProject {
  projectId: number; titleEn: string; titleAr: string; techStack: string; learnerName: string;
  liveUrl: string; repositoryUrl: string | null; isReviewed: boolean; liveStatus: LiveStatus; liveCheckedAt: string | null;
}

export interface ExerciseSummary {
  id: number; key: string; type: ExerciseType; topicId: number; topicTitleEn: string; topicTitleAr: string;
  difficulty: Difficulty; estimatedMinutes: number; titleEn: string; titleAr: string; status: PracticeStatus;
  skill: SkillArea; runner: ExerciseRunner; technologies: SkillArea[]; bestScore: number | null;
  /** Labels such as 'algorithms' and 'interview-prep'. */
  tags?: string[];
}
export interface PracticeTypeStats { type: ExerciseType; total: number; completed: number; attempted: number; }
export interface PracticeSkillStats {
  skill: SkillArea; total: number; completed: number; attempted: number; level: Difficulty;
  byDifficulty: { difficulty: Difficulty; total: number; completed: number }[];
}
export interface PracticeOverview {
  exercises: ExerciseSummary[]; stats: PracticeTypeStats[]; skills: PracticeSkillStats[];
  total: number; completed: number; attempted: number;
}
export interface WorkspaceFile { path: string; content: string; }
export interface ExerciseDetail {
  summary: ExerciseSummary; problemEn: string; problemAr: string; code: string | null; codeLanguage: string | null;
  expectedOutcomeEn: string; expectedOutcomeAr: string; hintCount: number;
  revealedHintsEn: string[]; revealedHintsAr: string[]; userAnswer: string | null; solutionRevealed: boolean;
  solutionEn: string | null; solutionAr: string | null; solutionCode: string | null; completedAt: string | null;
  starterFiles: WorkspaceFile[]; tests: string | null; dataset: string | null;
  scenarioEn: string; scenarioAr: string; requirementsEn: string[]; requirementsAr: string[];
  acceptanceEn: string[]; acceptanceAr: string[]; bonusEn: string[]; bonusAr: string[];
  savedFiles: WorkspaceFile[] | null; submissions: number; lastScore: number | null; lastSubmittedAt: string | null;
  checkedCriteria: number[]; solutionFiles: WorkspaceFile[] | null;
  /** Algorithm drills: worked examples (code), and input limits. */
  examples?: string[]; constraintsEn?: string[]; constraintsAr?: string[];
  /** Algorithm drills: sent only once the solution is revealed. */
  complexityEn?: string | null; complexityAr?: string | null; spokenAnswerEn?: string | null; spokenAnswerAr?: string | null;
  /** Code-reading drills: the file's name and source, and five questions whose answers arrive after a saved attempt. */
  reading?: CodeReading | null;
}

export type ReadingQuestionKind = 'what' | 'breaks' | 'where' | 'change' | 'test';

export interface CodeReading {
  fileName: string;
  lineCount: number;
  source: { topicId: number; topicTitleEn: string; topicTitleAr: string; phaseId: number; phaseTitleEn: string; phaseTitleAr: string } | null;
  questions: {
    kind: ReadingQuestionKind; questionEn: string; questionAr: string;
    /** null until the learner has saved an attempt. */
    answerEn: string | null; answerAr: string | null; lines: number[] | null;
  }[];
  answersUnlocked: boolean;
  /** The learner's saved answers, one per question. */
  myAnswers: string[] | null;
}

export interface PlaygroundProjectSummary {
  id: number; name: string; kind: WorkspaceKind; template: string | null; fileCount: number; sizeBytes: number;
  createdAt: string; updatedAt: string;
}
export interface PlaygroundProject { summary: PlaygroundProjectSummary; files: WorkspaceFile[]; }

export interface InterviewQuestion {
  id: number; key: string; category: InterviewCategory; topicId: number; topicTitleEn: string; topicTitleAr: string;
  difficulty: Difficulty; questionEn: string; questionAr: string; answerEn: string; answerAr: string;
  exampleCode: string | null; followUpEn: string | null; followUpAr: string | null;
  rating: InterviewRating | null; timesPracticed: number; lastPracticedAt: string | null;
}
export interface InterviewCategoryStats { category: InterviewCategory; total: number; confident: number; partial: number; needReview: number; }
export interface InterviewList { questions: InterviewQuestion[]; categories: InterviewCategoryStats[]; }
/** A topic in the /interviews topic filter, with its number of questions in the chosen category. */
export interface InterviewTopicOption { id: number; titleEn: string; titleAr: string; count: number; }
/** One page of /interviews questions; the topic filter's choices come with the first page only. */
export interface InterviewPage { items: InterviewQuestion[]; page: number; pageSize: number; totalCount: number; topics: InterviewTopicOption[] | null; }
/** Just enough of a question for the mock interview to choose from. */
export interface InterviewBrief { id: number; category: InterviewCategory; difficulty: Difficulty; }

export type NoteLinkType = 'topic' | 'project' | 'task' | 'question' | 'guided';
export interface Note {
  id: number; title: string; content: string; linkType: NoteLinkType | null; linkId: number | null;
  linkTitleEn: string | null; linkTitleAr: string | null; linkParentId: number | null; createdAt: string; updatedAt: string;
  /** For a Project library link: the step the note is about, if any. */
  guidedStepOrder?: number | null;
}
export interface NoteRequest {
  title: string; content: string; topicId: number | null; projectId: number | null;
  projectTaskId: number | null; interviewQuestionId: number | null;
  guidedProjectId?: number | null; guidedStepOrder?: number | null;
}

export interface ReviewItem {
  topicId: number; slug: string; titleEn: string; titleAr: string; skill: SkillArea; confidence: number | null;
  intervalDays: number; nextReviewOn: string; lastReviewedOn: string | null; reviewCount: number; daysOverdue: number;
}
export interface ReviewQueue { due: ReviewItem[]; upcoming: ReviewItem[]; suggested: TopicRef[]; rules: { confidence: number; days: number }[]; }

export interface Preferences { dailyGoalMinutes: number; allowSkippingPrerequisites: boolean; focusSkill: SkillArea | null; weekStartsOn: DayOfWeek; weeklyDigest: boolean; comebackReminder?: boolean; }

export interface OverallProgress { percent: number; doneTopics: number; remainingTopics: number; totalTopics: number; remainingMinutes: number; currentPhase: PhaseRef | null; }
export interface SkillProgress { skill: SkillArea; percent: number; done: number; total: number; averageConfidence: number | null; weight: number; }
export interface Activity { kind: string; titleEn: string; titleAr: string; at: string; entityId: number | null; parentId: number | null; minutes: number | null; }

export interface Dashboard {
  overall: OverallProgress; recommendation: Recommendation | null; projects: ProjectSummary[]; skills: SkillProgress[];
  recentActivity: Activity[]; reviewsDue: number; minutesThisWeek: number; streakDays: number;
  dailyGoalMinutes: number; minutesToday: number;
  /** The topic in progress the learner touched last, for "pick up where you left off". */
  resume?: ResumeTopic | null;
  /** The next topics, up to a week of the daily goal, for the printable week plan. */
  weekPlan?: WeekPlanTopic[];
}
export interface ResumeTopic { topicId: number; titleEn: string; titleAr: string; at: string; }
export interface WeekPlanTopic { topicId: number; titleEn: string; titleAr: string; minutes: number; phaseTitleEn: string; phaseTitleAr: string; }

export interface WeakTopic { topic: TopicRef; confidence: number | null; reason: string; }
export interface Achievement { code: string; params: Record<string, string>; at: string | null; }
export interface ProgressReport {
  overall: OverallProgress;
  formula: { skillWeights: Record<SkillArea, number>; priorityWeights: Record<TopicPriority, number> };
  skills: SkillProgress[];
  phases: { id: number; order: number; titleEn: string; titleAr: string; percent: number; done: number; total: number }[];
  confidence: { level: string; count: number }[];
  projects: ProjectSummary[]; practice: PracticeTypeStats[];
  interview: { total: number; confident: number; partial: number; needReview: number; notPracticed: number };
  weeklyStudy: { weekStart: string; minutes: number }[];
  achievements: Achievement[]; weakAreas: WeakTopic[]; totalMinutesStudied: number;
}

export interface WeeklyReview {
  weekStart: string; weekEnd: string; topicsCompleted: TopicRef[]; minutesStudied: number; previousWeekMinutes: number;
  sessionCount: number;
  tasksCompleted: { id: number; projectId: number; titleEn: string; titleAr: string; projectTitleEn: string; projectTitleAr: string }[];
  exercisesCompleted: number; questionsPracticed: number; weakTopics: WeakTopic[]; suggestions: Reason[];
  days: { date: string; minutes: number }[];
}

export interface ReadinessArea { key: string; score: number; level: 'gap' | 'developing' | 'solid' | 'strong'; evidence: { code: string; value: number; target: number }[]; nextStep: Reason; }
export interface CareerReadiness {
  areas: ReadinessArea[]; topGaps: string[];
  portfolio: { projectId: number; slug: string; titleEn: string; titleAr: string; items: PortfolioItem[]; isReviewed?: boolean }[];
}

export interface SearchHit { id: number; titleEn: string; titleAr: string; subtitleEn: string | null; subtitleAr: string | null; parentId: number | null; url: string | null; }
export type SearchCategory = 'topics' | 'projects' | 'tasks' | 'practice' | 'interview' | 'resources' | 'notes' | 'discussions';
export interface SearchResult { query: string; groups: { category: SearchCategory; items: SearchHit[] }[]; }

export interface LinkCheckResult { checked: number; verified: number; broken: number; unreachable: number; checkedAt: string; }

/** 'ok', or why suggestions couldn't be refreshed (cached ones may still be listed). */
export type VideoSuggestionStatus = 'ok' | 'not_configured' | 'quota_exceeded' | 'unavailable';
export interface TopicVideo {
  videoId: string; title: string; channelTitle: string; publishedAt: string | null; durationSeconds: number | null;
  /**
   * 'suggested' comes from the shared YouTube search; 'added' was added by this user from a link.
   * For project tasks: 'task' was picked for the task, 'topic' comes from one of its linked topics.
   */
  source: 'suggested' | 'added' | 'task' | 'topic'; addedId: number | null;
  isWatched: boolean; isBookmarked: boolean;
  /** The spoken language of a curated video; null for live suggestions and videos added by link. */
  language?: VideoLanguage | null; description?: string | null;
}
export interface VideoLibrary {
  phases: { id: number; order: number; titleEn: string; titleAr: string;
    topics: { id: number; slug: string; titleEn: string; titleAr: string; skill: SkillArea; videos: TopicVideo[] }[] }[];
  englishCount: number; arabicCount: number; watchedCount: number;
}
/** The video library without its videos: phases and topics with their counts (videos come per phase). */
export interface VideoOutlineTopic { id: number; slug: string; titleEn: string; titleAr: string; skill: SkillArea; arabic: number; english: number; watched: number; }
export interface VideoOutline {
  phases: { id: number; order: number; titleEn: string; titleAr: string; topics: VideoOutlineTopic[] }[];
  englishCount: number; arabicCount: number; watchedCount: number;
}
export type VideoLibraryTopic = VideoLibrary['phases'][number]['topics'][number];
/** A video the user saved, with the topic it was saved from. */
export interface SavedVideo { topicId: number; topicTitleEn: string; topicTitleAr: string; skill: SkillArea; savedAt: string; video: TopicVideo; }
export interface TopicVideos {
  status: VideoSuggestionStatus; searchQuery: string; videos: TopicVideo[];
  /** Task videos only: the topic that watched/saved flags are stored against. */
  progressTopicId?: number;
}

/** 1 = this topic, 2 = with the topics just before it, 3 = wider review. */
export type QuizLevel = 1 | 2 | 3;
export interface QuizLevelInfo {
  level: QuizLevel; available: boolean; unlocked: boolean; questionCount: number;
  bestScore: number | null; bestTotal: number | null; passed: boolean; attempts: number;
}
export interface QuizQuestion {
  id: number; topicId: number; topicTitleEn: string; topicTitleAr: string;
  questionEn: string; questionAr: string; optionsEn: string[]; optionsAr: string[];
}
export interface Quiz { topicId: number; level: QuizLevel; passPercent: number; levels: QuizLevelInfo[]; questions: QuizQuestion[]; }
export interface QuizResultItem { questionId: number; choice: number; correctIndex: number; isCorrect: boolean; explanationEn: string; explanationAr: string; }
export interface QuizResult { level: QuizLevel; score: number; total: number; passed: boolean; results: QuizResultItem[]; levels: QuizLevelInfo[]; }

// ----- Placement check (GET /api/placement) -----
export interface PlacementQuestion { id: number; phaseId: number; questionEn: string; questionAr: string; optionsEn: string[]; optionsAr: string[]; }
export interface PlacementQuiz { perPhase: number; questions: PlacementQuestion[]; }
export interface PlacementPhaseResult {
  phaseId: number; order: number; titleEn: string; titleAr: string; topicCount: number; correct: number; total: number; known: boolean;
}
export interface PlacementResult { phases: PlacementPhaseResult[]; }
export interface PlacementApplied { phaseIds: number[]; topicsMarked: number; }

// ----- Developer level (GET /api/skill-level) -----
export type VerificationTier = 'SelfReported' | 'Evidenced' | 'AutoChecked' | 'QuizVerified' | 'Reviewed';
export type EvidenceKind = 'Passive' | 'Knowledge' | 'Practical' | 'Project' | 'Quality';
export interface EvidenceScore { kind: EvidenceKind; score: number; points: number; maxPoints: number; }
export interface SkillRequirement { code: string; category: string | null; current: number; required: number; met: boolean; }
export interface LevelStatus { key: string; index: number; minXp: number; met: boolean; requirements: SkillRequirement[]; }
export interface ItemRef { type: 'topic' | 'exercise' | 'project'; id: number; level: number | null; }
export interface SkillAction { code: string; category: string | null; ref: ItemRef | null; titleEn: string | null; titleAr: string | null; amount: number | null; }
export interface CategoryScore { key: string; weight: number; score: number; proficiency: string; evidence: EvidenceScore[]; points: number; maxPoints: number; }
export interface TechnologyScore {
  skill: SkillArea; score: number; evidence: EvidenceScore[]; points: number; topicsDone: number; topicsTotal: number;
  exercisesDone: number; projectTasksDone: number; questionsAnswered: number; accuracy: number | null; proficiency: string;
}
export interface SkillStats {
  videosWatched: number; questionsAnswered: number; correctAnswers: number; accuracy: number | null; quizAttempts: number;
  topicsCompleted: number; exercisesCompleted: number; projectTasksCompleted: number; projectsCompleted: number;
  learningHours: number; technologiesMastered: number; verifiedPoints: number; selfReportedPoints: number;
}
export interface SkillWeakTopic { topicId: number; titleEn: string; titleAr: string; category: string; answered: number; correct: number; accuracy: number; }
export interface XpTransaction {
  id: number; sourceKey: string; activity: string; evidence: EvidenceKind; verification: VerificationTier;
  points: number; balance: number; categories: string[]; occurredAt: string | null; createdAt: string;
}
export interface SkillLevel {
  level: string; levelIndex: number; nextLevel: string | null; xpLevel: string; xpAheadOfSkills: boolean;
  xp: number; maxXp: number; overall: number; progressToNext: number; levels: LevelStatus[];
  categories: CategoryScore[]; technologies: TechnologyScore[]; stats: SkillStats;
  weakCategories: string[]; weakTopics: SkillWeakTopic[];
  nextLevelRequirements: { requirement: SkillRequirement; actions: SkillAction[] }[];
  assessment: { category: string; band: 'foundation' | 'consolidate' | 'stretch'; stale: boolean; checks: SkillAction[] }[];
  recentTransactions: XpTransaction[];
  levelHistory: { level: string; previousLevel: string; xp: number; overall: number; changedAt: string }[];
}
export interface XpHistory { items: XpTransaction[]; page: number; pageSize: number; total: number; }
export interface ProjectAssessment {
  projectId: number; criteria: string[]; scores: Record<string, number>; notes: string | null;
  verification: VerificationTier; updatedAt: string | null; countsTowardsLevel: boolean;
}

// ----- Tutorials and challenges -----
/** GET /topics/{id}/deeper: the optional second layer of a topic. A snippet's language is C# unless set. */
export interface DeepLayer {
  scenarioEn: string; scenarioAr: string;
  snippets: { titleEn: string; titleAr: string; code: string; output: string; noteEn: string; noteAr: string; language?: string | null }[];
  mistakes: { titleEn: string; titleAr: string; wrong: string; right: string; whyEn: string; whyAr: string; language?: string | null }[];
  lab: { minutes: number; titleEn: string; titleAr: string; goalEn: string; goalAr: string; stepsEn: string[]; stepsAr: string[]; doneWhenEn: string; doneWhenAr: string };
  questions: { questionEn: string; questionAr: string; answerEn: string; answerAr: string }[];
  spokenEn: string; spokenAr: string;
}
export interface Lesson {
  id: number; key: string; order: number; titleEn: string; titleAr: string; bodyEn: string; bodyAr: string;
  code: string | null; codeLanguage: string | null; output: string | null;
}
export interface Challenge {
  id: number; key: string; titleEn: string; titleAr: string; domain: string; difficulty: Difficulty; estimatedMinutes: number;
  runner: ExerciseRunner; points: number; solved: boolean; bestScore: number | null; submissions: number;
}
export interface ChallengeDomain { key: string; total: number; solved: number; points: number; maxPoints: number; }
export interface Challenges { items: Challenge[]; domains: ChallengeDomain[]; points: number; maxPoints: number; solved: number; }
export interface Submission { id: number; passed: number; total: number; createdAt: string; }
export interface SubmissionDetail extends Submission { exerciseId: number; files: WorkspaceFile[]; }

// ---- Discussions ----
export type NotificationKind = 'ReplyToDiscussion' | 'AnswerAccepted' | 'VoteMilestone';

export interface DiscussionSummary {
  id: number; topicId: number; topicTitleEn: string; topicTitleAr: string;
  /** Written by learners in any language; shown as typed, with dir="auto". */
  title: string; body: string;
  authorName: string | null; score: number; isPinned: boolean; hasAcceptedReply: boolean;
  replyCount: number; createdAt: string; myVote: number | null;
  /** The Project library project (and step) the question is about. */
  guided?: GuidedRef | null;
}
export interface GuidedRef { id: number; titleEn: string; titleAr: string; stepOrder: number | null; }
export interface ReplyDto {
  id: number; discussionId: number; authorId: string | null; authorName: string | null;
  body: string; score: number; isAccepted: boolean;
  createdAt: string; updatedAt: string; myVote: number | null;
}
export interface DiscussionDetail {
  id: number; topicId: number; topicTitleEn: string; topicTitleAr: string;
  title: string; body: string;
  authorId: string | null; authorName: string | null; score: number; isPinned: boolean;
  acceptedReplyId: number | null; createdAt: string; updatedAt: string;
  myVote: number | null; replies: ReplyDto[];
  guided?: GuidedRef | null;
}
export interface PagedDiscussions { items: DiscussionSummary[]; page: number; pageSize: number; total: number; }

export interface NotificationDto {
  id: number; kind: string; discussionId: number | null; projectId: number | null; guidedProjectId?: number | null;
  actorName: string | null; messageEn: string; messageAr: string;
  isRead: boolean; createdAt: string;
}
export interface PagedNotifications { items: NotificationDto[]; page: number; pageSize: number; total: number; }
export interface UnreadCount { count: number; }

// ---- Peer reviews ----
export type ReviewStatus = 'Open' | 'Claimed' | 'Completed' | 'Cancelled';
export interface ReviewRequest {
  /** A main project, or null when the request is for the Project library project in guidedProjectId. */
  id: number; projectId: number | null; guidedProjectId: number | null; projectTitleEn: string; projectTitleAr: string; techStack: string;
  requesterName: string; repositoryUrl: string; status: ReviewStatus; reviewerName: string | null;
  isMine: boolean; isReviewer: boolean; scores: Record<string, number> | null; notes: string | null;
  createdAt: string; claimedAt: string | null; completedAt: string | null;
  /** Portfolio checklist key → verdict, once a main-project review is done. */
  criteria?: Record<string, ReviewVerdict> | null;
  /** The three fixes the reviewer asked for. */
  threeFixes?: string[] | null;
  /** The requester's progress on the project (0-100) now. */
  progress?: number | null;
}
export type ReviewVerdict = 'pass' | 'needsWork';
/** A portfolio checklist item, the review form's pass/needs-work criteria (same rows as the career tab). */
export interface ReviewChecklistItem { key: string; titleEn: string; titleAr: string; descriptionEn: string; descriptionAr: string; }
export interface ReviewRequestLists {
  criteria: string[]; open: ReviewRequest[]; requested: ReviewRequest[]; reviewing: ReviewRequest[];
  checklist?: ReviewChecklistItem[] | null;
  /** Admin route only: every request of the chosen status. */
  all?: ReviewRequest[] | null;
  isAdmin?: boolean;
}
export interface SubmitReview {
  scores: Record<string, number>; notes: string | null; criteria?: Record<string, ReviewVerdict>; threeFixes?: string[];
}

// ---- Public profile ----
export interface ProfileSettings { isPublic: boolean; handle: string | null; }
/** POST /certificates: the learner's own certificate for a finished phase; the code is the verify link /c/{code}. */
export interface Certificate { code: string; phaseId: number; issuedAt: string; }

/** GET /certificates: a finished phase of the signed-in learner, with its certificate once issued. */
export interface MyCertificate {
  phaseId: number; phaseOrder: number; phaseTitleEn: string; phaseTitleAr: string; topicCount: number;
  code: string | null; issuedAt: string | null;
  /** The roadmap named on the certificate (null for certificates issued before roadmaps). */
  trackTitleEn?: string | null; trackTitleAr?: string | null;
}

/** GET /certificates/{code}: what anyone with the code sees (no email). */
export interface PublicCertificate {
  code: string; name: string; phaseOrder: number; phaseTitleEn: string; phaseTitleAr: string; topicCount: number; issuedAt: string;
  trackTitleEn?: string | null; trackTitleAr?: string | null;
}

export interface PublicProfile {
  handle: string; name: string; memberSince: string; level: string; xp: number;
  topicsCompleted: number; acceptedAnswers: number; reviewedProjects: number;
  paths: { id: number; nameEn: string; nameAr: string; iconName: string; percent: number }[];
  projects: { id: number; titleEn: string; titleAr: string; techStack: string; repositoryUrl: string | null; peerReviewed: boolean }[];
  libraryProjects: { id: number; titleEn: string; titleAr: string; techStack: string; level: Difficulty; repositoryUrl: string | null }[];
  /** Roadmap phases with every topic done. */
  completedPhases: { id: number; order: number; titleEn: string; titleAr: string }[];
}

// ---- Learning Paths ----
export interface PathSummary {
  id: number; slug: string; nameEn: string; nameAr: string;
  descriptionEn: string; descriptionAr: string; iconName: string;
  isBuiltIn: boolean; isPublic: boolean; creatorName: string | null;
  topicCount: number; progressPercent: number; isActivated: boolean;
}
/** `status` is "Completed" or "Pending". */
export interface PathTopicDto { topicId: number; titleEn: string; titleAr: string; sortOrder: number; status: string; }
export interface PathPhaseDto { phaseId: number; phaseNameEn: string; phaseNameAr: string; sortOrder: number; topics: PathTopicDto[]; }
/** Built-in paths list their phases; custom paths list individual topics. */
export interface PathDetail {
  id: number; slug: string; nameEn: string; nameAr: string;
  descriptionEn: string; descriptionAr: string; iconName: string;
  isBuiltIn: boolean; isPublic: boolean; creatorId: string | null; creatorName: string | null;
  createdAt: string; isActivated: boolean;
  phases: PathPhaseDto[]; topics: PathTopicDto[];
  /** Project library projects that only use this path's topics. */
  guidedProjects?: GuidedProjectRef[];
}

/** A Project library card (GET /guided-projects). */
export interface GuidedProjectSummary {
  id: number; key: string; skill: SkillArea; level: Difficulty; estimatedHours: number;
  titleEn: string; titleAr: string; summaryEn: string; summaryAr: string; techStack: string;
  stepCount: number; doneSteps: number;
}
export interface GuidedStep {
  id: number; key: string; order: number; titleEn: string; titleAr: string; bodyEn: string; bodyAr: string;
  code: string | null; codeLanguage: string | null; hintsEn: string[]; hintsAr: string[]; done: boolean; completedAt: string | null;
}
export interface GuidedProjectDetail {
  id: number; key: string; skill: SkillArea; level: Difficulty; estimatedHours: number;
  titleEn: string; titleAr: string; summaryEn: string; summaryAr: string; techStack: string;
  goalsEn: string[]; goalsAr: string[]; requirementsEn: string[]; requirementsAr: string[];
  acceptanceEn: string[]; acceptanceAr: string[]; stretchEn: string[]; stretchAr: string[];
  steps: GuidedStep[]; sameSkill: GuidedProjectSummary[];
  repositoryUrl: string | null;
  /** The roadmap topics the project practises, in roadmap order. */
  topicIds: number[];
}
/** A library project suggested on a topic page. */
export interface GuidedProjectRef {
  id: number; skill: SkillArea; level: Difficulty; titleEn: string; titleAr: string; stepCount: number; doneSteps: number;
}
/** The library project the learner is working on (GET /guided-projects/current). */
export interface CurrentGuidedProject extends GuidedProjectRef {
  nextStepTitleEn: string; nextStepTitleAr: string;
}

// ----- Quick review flashcards (GET /api/reviews/{topicId}/cards) -----
export interface Flashcard {
  kind: 'question' | 'objective'; frontEn: string; frontAr: string; backEn: string; backAr: string; whyEn: string; whyAr: string;
}
export interface FlashcardDeck { topicId: number; titleEn: string; titleAr: string; cards: Flashcard[]; }

// ---------- Job-market gap report (/market-gap) ----------
export type JobCountry = 'EG' | 'SA' | 'AE' | 'KW' | 'QA' | 'Other';
export type JobRoleType = 'Backend' | 'Fullstack' | 'Support' | 'Other';
export interface MarketGapTopic { id: number; titleEn: string; titleAr: string; isDone: boolean; }
export interface MarketGapPhase { id: number; order: number; titleEn: string; titleAr: string; }
export interface MarketGapSkill {
  tag: string; nameEn: string; nameAr: string; adCount: number; share: number;
  topics: MarketGapTopic[]; phase: MarketGapPhase | null;
}
export interface MarketGap { total: number; oldestPostedAt: string | null; newestPostedAt: string | null; skills: MarketGapSkill[]; }
export interface MarketGapMine { total: number; items: { skill: MarketGapSkill; nextTopic: MarketGapTopic }[]; }

// ---------- Anonymous interview experiences (/interview-experiences) ----------
export type CompanySize = 'Small' | 'Mid' | 'Large' | 'Unknown';
export type InterviewStageKind = 'Screening' | 'Technical' | 'Hr' | 'TakeHome' | 'Final';
export type InterviewOutcome = 'Offer' | 'Rejected' | 'NoAnswer' | 'Pending';
export type ExperienceStatus = 'Pending' | 'Approved' | 'Rejected';
export type ExperienceMatchStatus = 'Suggested' | 'Confirmed' | 'Dismissed';
export const COMPANY_SIZES: CompanySize[] = ['Small', 'Mid', 'Large', 'Unknown'];
export const STAGE_KINDS: InterviewStageKind[] = ['Screening', 'Technical', 'Hr', 'TakeHome', 'Final'];
export const INTERVIEW_OUTCOMES: InterviewOutcome[] = ['Offer', 'Rejected', 'NoAnswer', 'Pending'];
export interface ExperienceStage { name: string; kind: InterviewStageKind; durationMinutes: number | null; notes: string | null; }
export interface ExperienceTakeHome { description: string; hours: number | null; }
export interface SubmitExperience {
  country: JobCountry; companySize: CompanySize; roleType: JobRoleType; roleTitle: string; stages: ExperienceStage[];
  questions: string[]; takeHome: ExperienceTakeHome | null; outcome: InterviewOutcome; interviewedAt: string; publishConsent: boolean;
}
export interface InterviewExperience {
  id: number; country: JobCountry; companySize: CompanySize; roleType: JobRoleType; roleTitle: string; stages: ExperienceStage[];
  questions: { text: string; questionId: number | null }[]; takeHome: ExperienceTakeHome | null; outcome: InterviewOutcome; interviewedAt: string;
}
export interface InterviewExperienceList { items: InterviewExperience[]; approvedCount: number; from: string | null; to: string | null; }
export interface ExperienceQuestionCount { questionId: number; count: number; }
export interface ExperienceMatch {
  id: number; questionIndex: number; questionId: number; questionEn: string; questionAr: string; score: number; status: ExperienceMatchStatus;
}
export interface AdminExperience {
  id: number; country: JobCountry; companySize: CompanySize; roleType: JobRoleType; roleTitle: string; stages: ExperienceStage[];
  questions: string[]; takeHome: ExperienceTakeHome | null; outcome: InterviewOutcome; interviewedAt: string; status: ExperienceStatus;
  reviewReason: string | null; createdAt: string; matches: ExperienceMatch[];
}

// ---------- Interview English progress (GET /api/interview-english) ----------
export interface InterviewEnglishProgress { exerciseId: string; lastAttemptAt: string; criteria: Record<string, boolean>; }
