using DevPath.Api.Models;

namespace DevPath.Api.Data.Seeding;

// Shapes of the JSON seed files in /SeedData. Kept separate from the entities so the
// JSON can use friendly forms (arrays of lines, slugs instead of database ids).
// Code samples are NOT in the JSON: they live in SeedData/snippets as real .cs/.ts/.sql
// files so they're easy to read and edit. See SnippetStore.

public record PhaseSeed(
    string Slug, int Order, string TitleEn, string TitleAr,
    string DescriptionEn, string DescriptionAr, List<TopicSeed> Topics, bool AfterFirstJob = false);

/// <summary>A roadmap (tracks.json): its phases in order, by slug. Unpublished roadmaps are drafts, seen by admins only.</summary>
public record TrackSeed(
    string Slug, int Order, bool Published, string TitleEn, string TitleAr, string SummaryEn, string SummaryAr,
    string OutcomeEn, string OutcomeAr, List<string> Technologies, string Icon, List<string> Phases);

public record TopicSeed(
    string Slug, SkillArea Skill, TopicPriority Priority, int Minutes,
    string TitleEn, string TitleAr,
    string SummaryEn, string SummaryAr,
    string WhyEn, string WhyAr,
    string HowEn, string HowAr,
    string ExampleEn, string ExampleAr,
    string PracticeEn, string PracticeAr,
    string ChallengeEn, string ChallengeAr,
    List<string>? Prerequisites,
    List<string>? ObjectivesEn = null, List<string>? ObjectivesAr = null, Difficulty? Difficulty = null,
    bool RequiresQuizPass = false);

/// <summary>SeedData/market-demand.json: the latest job-market research run, per roadmap topic.</summary>
public record MarketDemandSeed(
    string Run, string PeriodFrom, string PeriodTo, int Postings, string Source,
    Dictionary<string, List<TopicDemandSeed>> Topics);

public record TopicDemandSeed(string Technology, int Postings, int Required, double Share);

/// <summary>SeedData/skill-tags.json: the job-ad skill tags and the topics (slugs, in learning order) that teach each.</summary>
public record SkillTagsSeed(List<SkillTagSeed> Tags);

public record SkillTagSeed(string Key, string NameEn, string NameAr, List<string>? Aliases, List<string> Topics);

public record ResourceSeed(
    string Key, string TitleEn, string? TitleAr, string Url, string Source,
    ResourceType Type, Difficulty Difficulty, bool Free, List<string> Topics,
    DateOnly? CheckedOn, int? CheckedStatus);

public record ProjectSeed(
    string Slug, int Order, string TitleEn, string TitleAr,
    string SummaryEn, string SummaryAr,
    List<string> RequirementsEn, List<string> RequirementsAr,
    string TechStack, string StartAfterPhase, List<MilestoneSeed> Milestones);

public record MilestoneSeed(
    string Key, string TitleEn, string TitleAr, string DescriptionEn, string DescriptionAr,
    List<TaskSeed> Tasks);

public record TaskSeed(
    string Key, string TitleEn, string TitleAr, string DescriptionEn, string DescriptionAr,
    List<string> CriteriaEn, List<string> CriteriaAr, int Minutes, TaskPriority Priority,
    List<string> Topics, bool ChangeRequest = false, int UnlockAt = 0);

/// <summary>One curated video in SeedData/videos.json ({ "topic-slug": [ ...videos ] }).</summary>
/// <summary>
/// A curated YouTube video. Language is "en" (default) or "ar"; Duration is "m:ss" or "h:mm:ss" as YouTube shows it.
/// </summary>
public record VideoSeed(string VideoId, string Title, string Channel, string? Language = null, string? Duration = null, string? Description = null)
{
    public VideoLanguage ParsedLanguage => Language?.ToLowerInvariant() switch
    {
        null or "" or "en" => VideoLanguage.English,
        "ar" => VideoLanguage.Arabic,
        _ => throw new InvalidDataException($"Unknown video language '{Language}' for {VideoId}; use \"en\" or \"ar\"."),
    };

    public int? DurationSeconds
    {
        get
        {
            if (string.IsNullOrWhiteSpace(Duration)) return null;
            var parts = Duration.Split(':').Select(int.Parse).ToArray();
            return parts.Aggregate(0, (total, part) => total * 60 + part);
        }
    }
}

/// <summary>One quiz question in SeedData/quizzes/*.json. Answer is the index of the correct option.</summary>
public record QuizSeed(
    string Key, string Topic, string QuestionEn, string QuestionAr,
    List<string> OptionsEn, List<string> OptionsAr, int Answer,
    string ExplanationEn, string ExplanationAr);

/// <summary>The written tutorial of one topic in SeedData/tutorials/*.json: its lessons in reading order.</summary>
public record TutorialSeed(string Topic, List<LessonSeed> Lessons);

public record LessonSeed(
    string Key, string TitleEn, string TitleAr, string BodyEn, string BodyAr,
    string? Code = null, string? Language = null, string? Output = null);

/// <summary>
/// The «Deeper layer» of one topic in SeedData/deeper/*.json. It is stored and served as it is (minus Topic), so the
/// same records are the API's answer: see <see cref="DeepLayerContent"/>.
/// </summary>
public record DeepLayerSeed(
    string Topic, string ScenarioEn, string ScenarioAr, List<DeepSnippet> Snippets, List<DeepMistake> Mistakes,
    DeepLab Lab, List<DeepQuestion> Questions, string SpokenEn, string SpokenAr)
{
    public DeepLayerContent ToContent() => new(ScenarioEn, ScenarioAr, Snippets, Mistakes, Lab, Questions, SpokenEn, SpokenAr);
}

public record DeepLayerContent(
    string ScenarioEn, string ScenarioAr, List<DeepSnippet> Snippets, List<DeepMistake> Mistakes,
    DeepLab Lab, List<DeepQuestion> Questions, string SpokenEn, string SpokenAr);

/// <summary>A runnable example and what it really prints.</summary>
public record DeepSnippet(string TitleEn, string TitleAr, string Code, string Output, string NoteEn, string NoteAr, string? Language = null);

/// <summary>A common mistake: the wrong version, the right one, and why.</summary>
public record DeepMistake(string TitleEn, string TitleAr, string Wrong, string Right, string WhyEn, string WhyAr, string? Language = null);

public record DeepLab(
    int Minutes, string TitleEn, string TitleAr, string GoalEn, string GoalAr,
    List<string> StepsEn, List<string> StepsAr, string DoneWhenEn, string DoneWhenAr);

public record DeepQuestion(string QuestionEn, string QuestionAr, string AnswerEn, string AnswerAr);

/// <summary>One Project library entry in SeedData/guided-projects/*.json, with its steps in order.</summary>
public record GuidedProjectSeed(
    string Key, SkillArea Skill, Difficulty Level, int Hours,
    string TitleEn, string TitleAr, string SummaryEn, string SummaryAr, string TechStack,
    List<string> GoalsEn, List<string> GoalsAr, List<string> RequirementsEn, List<string> RequirementsAr,
    List<string> AcceptanceEn, List<string> AcceptanceAr, List<string> StretchEn, List<string> StretchAr,
    List<GuidedStepSeed> Steps, List<string>? Topics = null);

public record GuidedStepSeed(
    string Key, string TitleEn, string TitleAr, string BodyEn, string BodyAr,
    List<string> HintsEn, List<string> HintsAr, string? Code = null, string? Language = null);

public record ChecklistSeed(string Key, string TitleEn, string TitleAr, string DescriptionEn, string DescriptionAr);

/// <summary>
/// One Practice Lab exercise in SeedData/practice/*.json. Code lives next to it in files:
/// a single snippet in snippets/practice/{key}.{ext} (+ {key}.solution.{ext}), or a multi-file
/// workspace in practice-files/{key}/starter/** and practice-files/{key}/solution/**, with the
/// automatic checks in practice-files/{key}/tests.cs | tests.js | tests.json.
/// </summary>
public record ExerciseSeed(
    string Key, ExerciseType Type, string Topic, Difficulty Difficulty, int Minutes,
    string TitleEn, string TitleAr, string ProblemEn, string ProblemAr,
    string ExpectedEn, string ExpectedAr,
    List<string> HintsEn, List<string> HintsAr,
    string SolutionEn, string SolutionAr,
    ExerciseRunner Runner = ExerciseRunner.None, string? Dataset = null, List<SkillArea>? Technologies = null,
    string? ScenarioEn = null, string? ScenarioAr = null,
    List<string>? RequirementsEn = null, List<string>? RequirementsAr = null,
    List<string>? AcceptanceEn = null, List<string>? AcceptanceAr = null,
    List<string>? BonusEn = null, List<string>? BonusAr = null,
    List<string>? Examples = null, List<string>? ConstraintsEn = null, List<string>? ConstraintsAr = null,
    string? ComplexityEn = null, string? ComplexityAr = null, string? SpokenEn = null, string? SpokenAr = null,
    List<string>? Tags = null, CodeReadingSeed? Reading = null);

/// <summary>A code-reading drill: the file (snippets/practice/{key}.{ext}) and its five questions.</summary>
public record CodeReadingSeed(string File, string SourceTopic, List<ReadingQuestion> Questions);

/// <summary>One question of a code-reading drill. Lines are the 1-based lines the answer points at.</summary>
public record ReadingQuestion(string Kind, string QuestionEn, string QuestionAr, string AnswerEn, string AnswerAr, List<int> Lines)
{
    /// <summary>The five questions every drill asks, in this order.</summary>
    public static readonly string[] Kinds = ["what", "breaks", "where", "change", "test"];
}

public record InterviewSeed(
    string Key, InterviewCategory Category, string Topic, Difficulty Difficulty,
    string QuestionEn, string QuestionAr, string AnswerEn, string AnswerAr,
    string? FollowUpEn, string? FollowUpAr);

public record LearningPathSeed(
    string Slug, string NameEn, string NameAr,
    string DescriptionEn, string DescriptionAr,
    string IconName, List<string> Phases);

/// <summary>
/// Loads code snippets from SeedData/snippets/{area}/{key}.{ext}.
/// The file extension decides the language label (cs → csharp, ts → typescript ...).
/// Exercise solutions use the suffix ".solution", e.g. practice/linq-filter.solution.cs.
/// </summary>
public class SnippetStore
{
    private static readonly Dictionary<string, string> Languages = new(StringComparer.OrdinalIgnoreCase)
    {
        [".cs"] = "csharp", [".ts"] = "typescript", [".sql"] = "sql", [".html"] = "html",
        [".css"] = "css", [".json"] = "json", [".sh"] = "bash", [".http"] = "http", [".txt"] = "text",
        [".yml"] = "yaml", [".dockerfile"] = "dockerfile", [".py"] = "python",
        [".kt"] = "kotlin", [".kts"] = "kotlin", [".xml"] = "xml"
    };

    private readonly Dictionary<string, (string Code, string Language)> _snippets = new(StringComparer.OrdinalIgnoreCase);

    public SnippetStore(string snippetsDirectory)
    {
        if (!Directory.Exists(snippetsDirectory)) return;
        foreach (var file in Directory.EnumerateFiles(snippetsDirectory, "*.*", SearchOption.AllDirectories))
        {
            var ext = Path.GetExtension(file);
            if (!Languages.TryGetValue(ext, out var language)) continue;
            var area = Path.GetFileName(Path.GetDirectoryName(file))!;
            var key = Path.GetFileNameWithoutExtension(file);
            var code = File.ReadAllText(file).Replace("\r\n", "\n").TrimEnd();
            _snippets[$"{area}/{key}"] = (code, language);
        }
    }

    public IReadOnlyCollection<string> Keys => _snippets.Keys;

    public (string? Code, string? Language) Get(string area, string key) =>
        _snippets.TryGetValue($"{area}/{key}", out var s) ? (s.Code, s.Language) : (null, null);
}

/// <summary>
/// Multi-file exercise workspaces in SeedData/practice-files/{key}/: starter/** and solution/** become
/// JSON file lists, tests.cs | tests.js | tests.json the exercise's automatic checks.
/// </summary>
public class PracticeFileStore(string directory)
{
    private static readonly System.Text.Json.JsonSerializerOptions Json = new(System.Text.Json.JsonSerializerDefaults.Web);
    private static readonly string[] TestFiles = ["tests.cs", "tests.js", "tests.json", "tests.py"];

    public bool Has(string key) => Directory.Exists(Path.Combine(directory, key));

    public string? Files(string key, string part)
    {
        var root = Path.Combine(directory, key, part);
        if (!Directory.Exists(root)) return null;
        var files = Directory.EnumerateFiles(root, "*", SearchOption.AllDirectories)
            .Select(f => new DevPath.Api.DTOs.WorkspaceFileDto(
                Path.GetRelativePath(root, f).Replace(Path.DirectorySeparatorChar, '/'),
                File.ReadAllText(f).Replace("\r\n", "\n")))
            .OrderBy(f => f.Path, StringComparer.Ordinal)
            .ToList();
        return files.Count == 0 ? null : System.Text.Json.JsonSerializer.Serialize(files, Json);
    }

    public string? Tests(string key) =>
        TestFiles.Select(name => Path.Combine(directory, key, name)).Where(File.Exists)
            .Select(f => File.ReadAllText(f).Replace("\r\n", "\n")).FirstOrDefault();
}
