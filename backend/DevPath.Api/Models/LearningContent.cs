namespace DevPath.Api.Models;

// ---------------------------------------------------------------------------
// Canonical learning content. These rows are created and updated by DbSeeder
// from the JSON files in Data/Seed. Each one has a stable "Slug" or "Key" so the
// seeder can upsert it without ever creating duplicates.
//
// Bilingual strategy: every translatable field has an En and an Ar column on the
// SAME row. There is never a separate Arabic topic — both languages share one Id.
// ---------------------------------------------------------------------------

public class Phase
{
    public int Id { get; set; }
    public required string Slug { get; set; }
    public int Order { get; set; }
    public required string TitleEn { get; set; }
    public required string TitleAr { get; set; }
    public string DescriptionEn { get; set; } = "";
    public string DescriptionAr { get; set; } = "";
    /// <summary>
    /// Set by the seeder: the phase belongs only to unpublished roadmaps. Drafts (and their topics, lessons, quizzes,
    /// exercises and questions) are hidden from everyone but administrators by AppDbContext's query filters.
    /// </summary>
    public bool IsDraft { get; set; }
    /// <summary>
    /// From the seed: a phase that can wait until after the first job ("after your first job"). It stays fully
    /// reachable; only labelled, so a learner knows they can go to the projects and the job hunt without it.
    /// </summary>
    public bool AfterFirstJob { get; set; }

    public List<Topic> Topics { get; set; } = [];
}

public class Topic
{
    public int Id { get; set; }
    public required string Slug { get; set; }
    public int PhaseId { get; set; }
    public Phase Phase { get; set; } = null!;
    public int Order { get; set; }
    /// <summary>Copied from its phase by the seeder, so the draft filter needs no join.</summary>
    public bool IsDraft { get; set; }

    public SkillArea Skill { get; set; }
    public TopicPriority Priority { get; set; }
    public int EstimatedMinutes { get; set; }

    public required string TitleEn { get; set; }
    public required string TitleAr { get; set; }

    /// <summary>What is it?</summary>
    public string SummaryEn { get; set; } = "";
    public string SummaryAr { get; set; } = "";
    /// <summary>Why does it matter?</summary>
    public string WhyEn { get; set; } = "";
    public string WhyAr { get; set; } = "";
    /// <summary>How does it work?</summary>
    public string HowEn { get; set; } = "";
    public string HowAr { get; set; } = "";
    /// <summary>Real-world example.</summary>
    public string ExampleEn { get; set; } = "";
    public string ExampleAr { get; set; } = "";

    /// <summary>Code is language-neutral, so it is stored once.</summary>
    public string? CodeSample { get; set; }
    public string? CodeLanguage { get; set; }

    public string PracticeTaskEn { get; set; } = "";
    public string PracticeTaskAr { get; set; } = "";
    public string ChallengeEn { get; set; } = "";
    public string ChallengeAr { get; set; } = "";

    public List<TopicPrerequisite> Prerequisites { get; set; } = [];
    public List<TopicPrerequisite> RequiredBy { get; set; } = [];
    public List<ResourceTopic> ResourceLinks { get; set; } = [];
    public List<ProjectTaskTopic> ProjectTaskLinks { get; set; } = [];
    // Per-user rows. AppDbContext's query filter limits them to the signed-in user,
    // so each holds at most one row (or none) whenever it is queried.
    public List<TopicProgress> ProgressRows { get; set; } = [];
    public List<ReviewSchedule> ReviewRows { get; set; } = [];

    /// <summary>What the learner can do after the topic, one objective per line (empty for older topics).</summary>
    public string ObjectivesEn { get; set; } = "";
    public string ObjectivesAr { get; set; } = "";
    /// <summary>How demanding the topic is; null where the seed doesn't say.</summary>
    public Difficulty? Difficulty { get; set; }
    /// <summary>Completing the topic needs a passed level-1 quiz (QuizService.PassPercent). Off for older topics.</summary>
    public bool RequiresQuizPass { get; set; }
    /// <summary>How often employers ask for the technologies this topic teaches (from docs/market-research).</summary>
    public List<TopicDemand> Demand { get; set; } = [];
}

/// <summary>Explicit many-to-many: Topic requires PrerequisiteTopic.</summary>
public class TopicPrerequisite
{
    public int TopicId { get; set; }
    public Topic Topic { get; set; } = null!;
    public int PrerequisiteTopicId { get; set; }
    public Topic PrerequisiteTopic { get; set; } = null!;
}

public class Resource
{
    public int Id { get; set; }
    public required string Key { get; set; }
    public required string TitleEn { get; set; }
    public string? TitleAr { get; set; }
    public required string Url { get; set; }
    public required string SourceName { get; set; }
    public ResourceType Type { get; set; }
    public Difficulty Difficulty { get; set; }
    public bool IsFree { get; set; } = true;

    // Verification is written by the link checker, never assumed by the seeder.
    public VerificationStatus VerificationStatus { get; set; }
    public DateTime? LastVerifiedAt { get; set; }
    public int? LastStatusCode { get; set; }

    public List<ResourceTopic> TopicLinks { get; set; } = [];
}

public class ResourceTopic
{
    public int ResourceId { get; set; }
    public Resource Resource { get; set; } = null!;
    public int TopicId { get; set; }
    public Topic Topic { get; set; } = null!;
}

public class PracticeExercise
{
    public int Id { get; set; }
    public required string Key { get; set; }
    public ExerciseType Type { get; set; }
    public int TopicId { get; set; }
    public Topic Topic { get; set; } = null!;
    public Difficulty Difficulty { get; set; }
    public int EstimatedMinutes { get; set; }

    public required string TitleEn { get; set; }
    public required string TitleAr { get; set; }
    public string ProblemEn { get; set; } = "";
    public string ProblemAr { get; set; } = "";
    /// <summary>Starting code: buggy code, code to review, or a starter snippet.</summary>
    public string? Code { get; set; }
    public string? CodeLanguage { get; set; }
    public string ExpectedOutcomeEn { get; set; } = "";
    public string ExpectedOutcomeAr { get; set; } = "";
    /// <summary>Hints separated by new lines; revealed one at a time.</summary>
    public string HintsEn { get; set; } = "";
    public string HintsAr { get; set; } = "";
    public string SolutionEn { get; set; } = "";
    public string SolutionAr { get; set; } = "";
    public string? SolutionCode { get; set; }

    /// <summary>The in-browser runner for this exercise's code (None: no runner).</summary>
    public ExerciseRunner Runner { get; set; }
    /// <summary>JSON array of { path, content }: the files the learner starts from. Null: <see cref="Code"/> is the only file.</summary>
    public string? StarterFiles { get; set; }
    /// <summary>JSON array of { path, content }: the model solution, sent only once it is revealed.</summary>
    public string? SolutionFiles { get; set; }
    /// <summary>Automatic checks: C# or JavaScript test code, or a JSON spec of expected SQL results.</summary>
    public string? Tests { get; set; }
    /// <summary>SQL exercises: the sample database they run against (shop, hr, school).</summary>
    public string? Dataset { get; set; }
    /// <summary>Integrated challenges: the skills they combine, comma separated (e.g. "AspNetCore,Angular,SqlServer").</summary>
    public string? Technologies { get; set; }
    public string ScenarioEn { get; set; } = "";
    public string ScenarioAr { get; set; } = "";
    /// <summary>Line-separated lists.</summary>
    public string RequirementsEn { get; set; } = "";
    public string RequirementsAr { get; set; } = "";
    public string AcceptanceEn { get; set; } = "";
    public string AcceptanceAr { get; set; } = "";
    public string BonusEn { get; set; } = "";
    public string BonusAr { get; set; } = "";
    /// <summary>Algorithm drills: worked examples, one per line (code, the same in both languages).</summary>
    public string Examples { get; set; } = "";
    /// <summary>Algorithm drills: input limits, one per line.</summary>
    public string ConstraintsEn { get; set; } = "";
    public string ConstraintsAr { get; set; } = "";
    /// <summary>Algorithm drills: the time and space cost of the reference solution, sent only once the solution is revealed.</summary>
    public string ComplexityEn { get; set; } = "";
    public string ComplexityAr { get; set; } = "";
    /// <summary>Algorithm drills: a 60-second answer to read out loud, sent only once the solution is revealed.</summary>
    public string SpokenAnswerEn { get; set; } = "";
    public string SpokenAnswerAr { get; set; } = "";
    /// <summary>Labels such as "algorithms" and "interview-prep", comma separated (see ExerciseTags).</summary>
    public string? Tags { get; set; }

    /// <summary>Code-reading drills: the name of the file shown in the reader (its text is Code).</summary>
    public string? ReadingFileName { get; set; }
    /// <summary>Code-reading drills: the topic (and so the phase) the file comes from.</summary>
    public int? ReadingSourceTopicId { get; set; }
    public Topic? ReadingSourceTopic { get; set; }
    /// <summary>Code-reading drills: the five questions with their answers and line references, as JSON.
    /// Answers are sent only once the learner has saved an attempt.</summary>
    public string? ReadingQuestions { get; set; }

    /// <summary>Per-user rows, filtered to the signed-in user (at most one).</summary>
    public List<PracticeProgress> ProgressRows { get; set; } = [];
}

/// <summary>The labels an exercise can carry; /practice filters on them with ?tag=.</summary>
public static class ExerciseTags
{
    public const string Algorithms = "algorithms";
    public const string InterviewPrep = "interview-prep";
    public const string CodeReading = "code-reading";
    public static readonly IReadOnlySet<string> All = new HashSet<string> { Algorithms, InterviewPrep, CodeReading };

    public static IReadOnlyList<string> Parse(string? csv) =>
        string.IsNullOrEmpty(csv) ? [] : csv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}

public class InterviewQuestion
{
    public int Id { get; set; }
    public required string Key { get; set; }
    public InterviewCategory Category { get; set; }
    public int TopicId { get; set; }
    public Topic Topic { get; set; } = null!;
    public Difficulty Difficulty { get; set; }

    public required string QuestionEn { get; set; }
    public required string QuestionAr { get; set; }
    public string AnswerEn { get; set; } = "";
    public string AnswerAr { get; set; } = "";
    public string? ExampleCode { get; set; }
    public string? FollowUpEn { get; set; }
    public string? FollowUpAr { get; set; }

    /// <summary>Per-user rows, filtered to the signed-in user (at most one).</summary>
    public List<InterviewProgress> ProgressRows { get; set; } = [];
}

/// <summary>
/// Job-market evidence for a topic: in a research run, how many of the analysed job postings asked for one of the
/// technologies the topic teaches. Written by the seeder from SeedData/market-demand.json (made by
/// tools/market-research/analyze.mjs), so it changes only when a new research run is published.
/// </summary>
public class TopicDemand
{
    public int Id { get; set; }
    public int TopicId { get; set; }
    public Topic Topic { get; set; } = null!;
    public required string Technology { get; set; }
    /// <summary>Distinct postings that list the technology (required or preferred), and how many of them require it.</summary>
    public int Postings { get; set; }
    public int Required { get; set; }
    /// <summary>Percentage of the run's postings, e.g. 38.9.</summary>
    public double Share { get; set; }
    public int TotalPostings { get; set; }
    /// <summary>The research run, e.g. "2026-11-06", and the period its postings were published in.</summary>
    public required string Run { get; set; }
    public required string PeriodFrom { get; set; }
    public required string PeriodTo { get; set; }
}
