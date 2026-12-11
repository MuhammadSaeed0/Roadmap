using System.Text.Json;
using System.Text.Json.Serialization;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Data.Seeding;

/// <summary>
/// Idempotent content seeder.
///
/// * Every content row is matched by its stable Slug/Key, then inserted or updated.
///   Running it twice produces no changes the second time (EF only issues UPDATEs
///   for values that actually changed).
/// * Link tables (prerequisites, resource ↔ topic, task ↔ topic) are synchronised:
///   links removed from the JSON are removed from the database.
/// * User-owned tables (progress, notes, sessions, ...) are never touched.
/// </summary>
public class DbSeeder(AppDbContext db, ILogger<DbSeeder> logger, IHostEnvironment env)
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private SnippetStore _snippets = null!;
    private PracticeFileStore _practiceFiles = null!;

    public static string DefaultSeedDirectory => Path.Combine(AppContext.BaseDirectory, "SeedData");

    /// <summary>
    /// Phases taken out of the content for good. The seeder never deletes phases or topics that disappear from the
    /// seed files (and a phase in no roadmap would become visible), so these are removed explicitly, with their topics,
    /// exercises and interview questions. The AI roadmap was removed on 2026-11-30.
    /// </summary>
    public static readonly IReadOnlyList<string> RetiredPhaseSlugs =
        ["ai-llm-foundations", "ai-python-for-devs", "ai-dotnet-models", "ai-prompt-engineering"];

    /// <summary>
    /// Deletes the retired phases and everything that belongs to them; does nothing once they are gone. Progress,
    /// lessons, quizzes, videos, discussions and certificates go with them through the database's cascades; notes and
    /// study sessions stay, without their topic. Query filters are ignored: this is maintenance, not a user's view.
    /// </summary>
    private async Task RemoveRetiredPhasesAsync(CancellationToken ct)
    {
        var phaseIds = await db.Phases.IgnoreQueryFilters().Where(p => RetiredPhaseSlugs.Contains(p.Slug)).Select(p => p.Id).ToListAsync(ct);
        if (phaseIds.Count == 0) return;
        var topicIds = await db.Topics.IgnoreQueryFilters().Where(t => phaseIds.Contains(t.PhaseId)).Select(t => t.Id).ToListAsync(ct);
        var questionIds = await db.InterviewQuestions.IgnoreQueryFilters().Where(q => topicIds.Contains(q.TopicId)).Select(q => q.Id).ToListAsync(ct);

        await db.Notes.IgnoreQueryFilters().Where(n => n.TopicId != null && topicIds.Contains(n.TopicId.Value))
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.TopicId, (int?)null), ct);
        await db.Notes.IgnoreQueryFilters().Where(n => n.InterviewQuestionId != null && questionIds.Contains(n.InterviewQuestionId.Value))
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.InterviewQuestionId, (int?)null), ct);
        await db.StudySessions.IgnoreQueryFilters().Where(x => x.TopicId != null && topicIds.Contains(x.TopicId.Value))
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.TopicId, (int?)null), ct);
        await db.TopicPrerequisites.IgnoreQueryFilters()
            .Where(p => topicIds.Contains(p.TopicId) || topicIds.Contains(p.PrerequisiteTopicId)).ExecuteDeleteAsync(ct);
        await db.LearningPathTopics.IgnoreQueryFilters().Where(l => topicIds.Contains(l.TopicId)).ExecuteDeleteAsync(ct);
        await db.LearningPathPhases.IgnoreQueryFilters().Where(l => phaseIds.Contains(l.PhaseId)).ExecuteDeleteAsync(ct);
        await db.PracticeExercises.IgnoreQueryFilters().Where(e => topicIds.Contains(e.TopicId)).ExecuteDeleteAsync(ct);
        await db.InterviewQuestions.IgnoreQueryFilters().Where(q => topicIds.Contains(q.TopicId)).ExecuteDeleteAsync(ct);
        await db.Topics.IgnoreQueryFilters().Where(t => topicIds.Contains(t.Id)).ExecuteDeleteAsync(ct);
        await db.Phases.IgnoreQueryFilters().Where(p => phaseIds.Contains(p.Id)).ExecuteDeleteAsync(ct);
        logger.LogInformation("Removed {Phases} retired phases with {Topics} topics", phaseIds.Count, topicIds.Count);
    }

    public async Task SeedAsync(string? seedDirectory = null, CancellationToken ct = default)
    {
        var dir = seedDirectory ?? DefaultSeedDirectory;
        var content = SeedContent.Load(dir, JsonOptions);
        content.Validate();
        _snippets = new SnippetStore(Path.Combine(dir, "snippets"));
        _practiceFiles = new PracticeFileStore(Path.Combine(dir, "practice-files"));

        // With connection resiliency (EnableRetryOnFailure) an explicit transaction must run
        // inside the execution strategy, so the whole unit can be retried as one.
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var tx = await db.Database.BeginTransactionAsync(ct);

            await RemoveRetiredPhasesAsync(ct);
            var phases = await SeedPhasesAsync(content.Phases, ct);
            var topics = await SeedTopicsAsync(content.Phases, phases, ct);
            await SyncPrerequisitesAsync(content.Phases, topics, ct);
            await SyncTracksAsync(content.Tracks, phases, topics, ct);
            await SeedResourcesAsync(content.Resources, topics, ct);
            await SeedProjectsAsync(content.Projects, phases, topics, ct);
            await SeedChecklistAsync(content.Checklist, ct);
            await SeedExercisesAsync(content.Exercises, topics, ct);
            await SeedInterviewsAsync(content.Interviews, topics, ct);
            await SyncCuratedVideosAsync(content.Videos, topics, ct);
            await SyncProjectTaskVideosAsync(content.TaskVideos, ct);
            await SyncQuizzesAsync(content.Quizzes, topics, ct);
            await SyncTutorialsAsync(content.Tutorials, topics, ct);
            await SyncDeepLayersAsync(content.DeepLayers, topics, ct);
            await SyncGuidedProjectsAsync(content.GuidedProjects, topics, ct);
            await SyncMarketDemandAsync(content.MarketDemand, topics, ct);
            await SyncSkillTagsAsync(content.SkillTags, topics, ct);
            await SeedLearningPathsAsync(content.LearningPaths, phases, ct);

            await tx.CommitAsync(ct);
        });

        logger.LogInformation(
            "Seed complete ({Environment}): {Phases} phases, {Topics} topics, {Resources} resources, {Projects} projects, {Exercises} exercises, {Questions} interview questions, {Videos} videos, {TaskVideos} project videos, {Quiz} quiz questions",
            env.EnvironmentName, content.Phases.Count, content.Phases.Sum(p => p.Topics.Count), content.Resources.Count,
            content.Projects.Count, content.Exercises.Count, content.Interviews.Count, content.Videos.Sum(v => v.Value.Count),
            content.TaskVideos.Sum(v => v.Value.Count), content.Quizzes.Count);
    }

    private async Task<Dictionary<string, Phase>> SeedPhasesAsync(List<PhaseSeed> seeds, CancellationToken ct)
    {
        var existing = await db.Phases.ToDictionaryAsync(p => p.Slug, ct);
        foreach (var s in seeds)
        {
            if (!existing.TryGetValue(s.Slug, out var p))
            {
                p = new Phase { Slug = s.Slug, TitleEn = s.TitleEn, TitleAr = s.TitleAr };
                db.Phases.Add(p);
                existing[s.Slug] = p;
            }
            p.Order = s.Order;
            p.TitleEn = s.TitleEn;
            p.TitleAr = s.TitleAr;
            p.DescriptionEn = s.DescriptionEn;
            p.DescriptionAr = s.DescriptionAr;
            p.AfterFirstJob = s.AfterFirstJob;
        }
        await db.SaveChangesAsync(ct);
        return existing;
    }

    /// <summary>
    /// Upserts the roadmaps and their phase lists, then marks draft content: a phase is a draft when every roadmap that
    /// holds it is unpublished (a phase in no roadmap stays visible). Its topics copy the flag.
    /// </summary>
    private async Task SyncTracksAsync(
        List<TrackSeed> seeds, Dictionary<string, Phase> phases, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var existing = await db.Tracks.Include(t => t.Phases).ToDictionaryAsync(t => t.Slug, ct);
        foreach (var s in seeds)
        {
            if (!existing.TryGetValue(s.Slug, out var t))
            {
                t = new Track { Slug = s.Slug, TitleEn = s.TitleEn, TitleAr = s.TitleAr };
                db.Tracks.Add(t);
                existing[s.Slug] = t;
            }
            t.Order = s.Order;
            t.IsPublished = s.Published;
            t.TitleEn = s.TitleEn;
            t.TitleAr = s.TitleAr;
            t.SummaryEn = s.SummaryEn;
            t.SummaryAr = s.SummaryAr;
            t.OutcomeEn = s.OutcomeEn;
            t.OutcomeAr = s.OutcomeAr;
            t.Technologies = string.Join(',', s.Technologies);
            t.Icon = s.Icon;

            var wanted = s.Phases.Select((slug, i) => (Id: phases[slug].Id, Position: i + 1)).ToList();
            t.Phases.RemoveAll(tp => wanted.All(w => w.Id != tp.PhaseId));
            foreach (var (id, position) in wanted)
            {
                var row = t.Phases.FirstOrDefault(tp => tp.PhaseId == id);
                if (row is null) t.Phases.Add(row = new TrackPhase { PhaseId = id });
                row.Position = position;
            }
        }
        foreach (var gone in existing.Values.Where(t => seeds.All(s => s.Slug != t.Slug)).ToList())
            db.Tracks.Remove(gone);

        var tracksOf = seeds.SelectMany(s => s.Phases.Select(slug => (slug, s.Published))).ToLookup(x => x.slug, x => x.Published);
        foreach (var phase in phases.Values)
            phase.IsDraft = tracksOf[phase.Slug].Any() && !tracksOf[phase.Slug].Any(published => published);
        var draftIds = phases.Values.Where(p => p.IsDraft).Select(p => p.Id).ToHashSet();
        foreach (var topic in topics.Values) topic.IsDraft = draftIds.Contains(topic.PhaseId);
        await db.SaveChangesAsync(ct);
    }

    private async Task<Dictionary<string, Topic>> SeedTopicsAsync(
        List<PhaseSeed> seeds, Dictionary<string, Phase> phases, CancellationToken ct)
    {
        var existing = await db.Topics.ToDictionaryAsync(t => t.Slug, ct);
        foreach (var phase in seeds)
        {
            var order = 0;
            foreach (var s in phase.Topics)
            {
                if (!existing.TryGetValue(s.Slug, out var t))
                {
                    t = new Topic { Slug = s.Slug, TitleEn = s.TitleEn, TitleAr = s.TitleAr };
                    db.Topics.Add(t);
                    existing[s.Slug] = t;
                }
                t.PhaseId = phases[phase.Slug].Id;
                t.Order = ++order;
                t.Skill = s.Skill;
                t.Priority = s.Priority;
                t.EstimatedMinutes = s.Minutes;
                t.TitleEn = s.TitleEn;
                t.TitleAr = s.TitleAr;
                t.SummaryEn = s.SummaryEn;
                t.SummaryAr = s.SummaryAr;
                t.WhyEn = s.WhyEn;
                t.WhyAr = s.WhyAr;
                t.HowEn = s.HowEn;
                t.HowAr = s.HowAr;
                t.ExampleEn = s.ExampleEn;
                t.ExampleAr = s.ExampleAr;
                (t.CodeSample, t.CodeLanguage) = _snippets.Get("topics", s.Slug);
                t.PracticeTaskEn = s.PracticeEn;
                t.PracticeTaskAr = s.PracticeAr;
                t.ChallengeEn = s.ChallengeEn;
                t.ChallengeAr = s.ChallengeAr;
                t.ObjectivesEn = string.Join('\n', s.ObjectivesEn ?? []);
                t.ObjectivesAr = string.Join('\n', s.ObjectivesAr ?? []);
                t.Difficulty = s.Difficulty;
                t.RequiresQuizPass = s.RequiresQuizPass;
            }
        }
        await db.SaveChangesAsync(ct);
        return existing;
    }

    /// <summary>Replaces the market evidence with the latest research run (or clears it when there is none).</summary>
    private async Task SyncMarketDemandAsync(MarketDemandSeed? seed, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        db.TopicDemand.RemoveRange(await db.TopicDemand.ToListAsync(ct));
        if (seed is not null)
            foreach (var (slug, rows) in seed.Topics)
                foreach (var r in rows)
                    db.TopicDemand.Add(new TopicDemand
                    {
                        TopicId = topics[slug].Id, Technology = r.Technology, Postings = r.Postings, Required = r.Required, Share = r.Share,
                        TotalPostings = seed.Postings, Run = seed.Run, PeriodFrom = seed.PeriodFrom, PeriodTo = seed.PeriodTo,
                    });
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Makes SkillTag/SkillTagTopic match skill-tags.json: tags are kept by key (job ads refer to them), links rebuilt.</summary>
    private async Task SyncSkillTagsAsync(List<SkillTagSeed> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var existing = await db.SkillTags.IgnoreQueryFilters().Include(t => t.Topics).ToDictionaryAsync(t => t.Key, ct);
        db.SkillTags.RemoveRange(existing.Values.Where(t => seeds.All(s => s.Key != t.Key)));
        foreach (var seed in seeds)
        {
            if (!existing.TryGetValue(seed.Key, out var tag))
            {
                tag = new SkillTag { Key = seed.Key, NameEn = seed.NameEn, NameAr = seed.NameAr };
                db.SkillTags.Add(tag);
            }
            tag.NameEn = seed.NameEn;
            tag.NameAr = seed.NameAr;
            tag.Aliases = seed.Aliases ?? [];
            var order = seed.Topics.Select((slug, i) => (topics[slug].Id, i)).ToDictionary(x => x.Id, x => x.i);
            foreach (var link in tag.Topics.Where(l => !order.ContainsKey(l.TopicId)).ToList()) tag.Topics.Remove(link);
            foreach (var link in tag.Topics) link.Order = order[link.TopicId];
            foreach (var (topicId, i) in order.Where(o => tag.Topics.All(l => l.TopicId != o.Key)).Select(o => (o.Key, o.Value)))
                tag.Topics.Add(new SkillTagTopic { TopicId = topicId, Order = i });
        }
        await db.SaveChangesAsync(ct);
    }

    private async Task SyncPrerequisitesAsync(List<PhaseSeed> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var desired = seeds.SelectMany(p => p.Topics)
            .SelectMany(t => (t.Prerequisites ?? []).Select(pre => (topics[t.Slug].Id, topics[pre].Id)))
            .ToHashSet();

        var current = await db.TopicPrerequisites.ToListAsync(ct);
        db.TopicPrerequisites.RemoveRange(current.Where(c => !desired.Contains((c.TopicId, c.PrerequisiteTopicId))));
        var currentKeys = current.Select(c => (c.TopicId, c.PrerequisiteTopicId)).ToHashSet();
        foreach (var (topicId, preId) in desired.Where(d => !currentKeys.Contains(d)))
            db.TopicPrerequisites.Add(new TopicPrerequisite { TopicId = topicId, PrerequisiteTopicId = preId });

        await db.SaveChangesAsync(ct);
    }

    private async Task SeedResourcesAsync(List<ResourceSeed> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var existing = await db.Resources.Include(r => r.TopicLinks).ToDictionaryAsync(r => r.Key, ct);
        foreach (var s in seeds)
        {
            if (!existing.TryGetValue(s.Key, out var r))
            {
                r = new Resource { Key = s.Key, TitleEn = s.TitleEn, Url = s.Url, SourceName = s.Source };
                // Only record a verification that actually happened (see resources.json "checkedOn").
                if (s.CheckedOn is { } checkedOn && s.CheckedStatus is >= 200 and < 400)
                {
                    r.VerificationStatus = VerificationStatus.Verified;
                    r.LastVerifiedAt = checkedOn.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
                    r.LastStatusCode = s.CheckedStatus;
                }
                db.Resources.Add(r);
            }
            r.TitleEn = s.TitleEn;
            r.TitleAr = s.TitleAr;
            r.Url = s.Url;
            r.SourceName = s.Source;
            r.Type = s.Type;
            r.Difficulty = s.Difficulty;
            r.IsFree = s.Free;

            var wanted = s.Topics.Select(slug => topics[slug].Id).ToHashSet();
            r.TopicLinks.RemoveAll(l => !wanted.Contains(l.TopicId));
            foreach (var id in wanted.Where(id => r.TopicLinks.All(l => l.TopicId != id)))
                r.TopicLinks.Add(new ResourceTopic { TopicId = id });
        }
        await db.SaveChangesAsync(ct);
    }

    private async Task SeedProjectsAsync(
        List<ProjectSeed> seeds, Dictionary<string, Phase> phases, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var projects = await db.Projects.ToDictionaryAsync(p => p.Slug, ct);
        var milestones = await db.ProjectMilestones.ToDictionaryAsync(m => m.Key, ct);
        var tasks = await db.ProjectTasks.Include(t => t.TopicLinks).ToDictionaryAsync(t => t.Key, ct);

        foreach (var s in seeds)
        {
            if (!projects.TryGetValue(s.Slug, out var p))
            {
                p = new Project { Slug = s.Slug, TitleEn = s.TitleEn, TitleAr = s.TitleAr, TechStack = s.TechStack };
                db.Projects.Add(p);
            }
            p.Order = s.Order;
            p.TitleEn = s.TitleEn;
            p.TitleAr = s.TitleAr;
            p.SummaryEn = s.SummaryEn;
            p.SummaryAr = s.SummaryAr;
            p.RequirementsEn = string.Join('\n', s.RequirementsEn);
            p.RequirementsAr = string.Join('\n', s.RequirementsAr);
            p.TechStack = s.TechStack;
            p.StartAfterPhase = phases[s.StartAfterPhase];

            var mOrder = 0;
            foreach (var ms in s.Milestones)
            {
                if (!milestones.TryGetValue(ms.Key, out var m))
                {
                    m = new ProjectMilestone { Key = ms.Key, TitleEn = ms.TitleEn, TitleAr = ms.TitleAr };
                    db.ProjectMilestones.Add(m);
                }
                m.Project = p;
                m.Order = ++mOrder;
                m.TitleEn = ms.TitleEn;
                m.TitleAr = ms.TitleAr;
                m.DescriptionEn = ms.DescriptionEn;
                m.DescriptionAr = ms.DescriptionAr;

                var tOrder = 0;
                foreach (var ts in ms.Tasks)
                {
                    if (!tasks.TryGetValue(ts.Key, out var t))
                    {
                        t = new ProjectTask { Key = ts.Key, TitleEn = ts.TitleEn, TitleAr = ts.TitleAr };
                        db.ProjectTasks.Add(t);
                    }
                    t.Milestone = m;
                    t.Order = ++tOrder;
                    t.TitleEn = ts.TitleEn;
                    t.TitleAr = ts.TitleAr;
                    t.DescriptionEn = ts.DescriptionEn;
                    t.DescriptionAr = ts.DescriptionAr;
                    t.AcceptanceCriteriaEn = string.Join('\n', ts.CriteriaEn);
                    t.AcceptanceCriteriaAr = string.Join('\n', ts.CriteriaAr);
                    t.EstimatedMinutes = ts.Minutes;
                    t.Priority = ts.Priority;
                    t.IsChangeRequest = ts.ChangeRequest;
                    t.UnlockAtPercent = ts.UnlockAt;

                    var wanted = ts.Topics.Select(slug => topics[slug].Id).ToHashSet();
                    t.TopicLinks.RemoveAll(l => !wanted.Contains(l.TopicId));
                    foreach (var id in wanted.Where(id => t.TopicLinks.All(l => l.TopicId != id)))
                        t.TopicLinks.Add(new ProjectTaskTopic { TopicId = id });
                }
            }
        }
        await db.SaveChangesAsync(ct);
    }

    private async Task SeedChecklistAsync(List<ChecklistSeed> seeds, CancellationToken ct)
    {
        var existing = await db.PortfolioChecklistItems.ToDictionaryAsync(i => i.Key, ct);
        var order = 0;
        foreach (var s in seeds)
        {
            if (!existing.TryGetValue(s.Key, out var i))
            {
                i = new PortfolioChecklistItem { Key = s.Key, TitleEn = s.TitleEn, TitleAr = s.TitleAr };
                db.PortfolioChecklistItems.Add(i);
            }
            i.Order = ++order;
            i.TitleEn = s.TitleEn;
            i.TitleAr = s.TitleAr;
            i.DescriptionEn = s.DescriptionEn;
            i.DescriptionAr = s.DescriptionAr;
        }
        await db.SaveChangesAsync(ct);
    }

    private async Task SeedExercisesAsync(List<ExerciseSeed> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var existing = await db.PracticeExercises.ToDictionaryAsync(e => e.Key, ct);
        foreach (var s in seeds)
        {
            if (!existing.TryGetValue(s.Key, out var e))
            {
                e = new PracticeExercise { Key = s.Key, TitleEn = s.TitleEn, TitleAr = s.TitleAr };
                db.PracticeExercises.Add(e);
            }
            e.Type = s.Type;
            e.TopicId = topics[s.Topic].Id;
            e.Difficulty = s.Difficulty;
            e.EstimatedMinutes = s.Minutes;
            e.TitleEn = s.TitleEn;
            e.TitleAr = s.TitleAr;
            e.ProblemEn = s.ProblemEn;
            e.ProblemAr = s.ProblemAr;
            (e.Code, e.CodeLanguage) = _snippets.Get("practice", s.Key);
            e.ExpectedOutcomeEn = s.ExpectedEn;
            e.ExpectedOutcomeAr = s.ExpectedAr;
            e.HintsEn = string.Join('\n', s.HintsEn);
            e.HintsAr = string.Join('\n', s.HintsAr);
            e.SolutionEn = s.SolutionEn;
            e.SolutionAr = s.SolutionAr;
            e.SolutionCode = _snippets.Get("practice", s.Key + ".solution").Code;
            e.Runner = s.Runner;
            e.StarterFiles = _practiceFiles.Files(s.Key, "starter");
            e.SolutionFiles = _practiceFiles.Files(s.Key, "solution");
            e.Tests = _practiceFiles.Tests(s.Key);
            e.Dataset = s.Dataset;
            e.Technologies = s.Technologies is { Count: > 0 } ? string.Join(',', s.Technologies) : null;
            e.ScenarioEn = s.ScenarioEn ?? "";
            e.ScenarioAr = s.ScenarioAr ?? "";
            e.RequirementsEn = string.Join('\n', s.RequirementsEn ?? []);
            e.RequirementsAr = string.Join('\n', s.RequirementsAr ?? []);
            e.AcceptanceEn = string.Join('\n', s.AcceptanceEn ?? []);
            e.AcceptanceAr = string.Join('\n', s.AcceptanceAr ?? []);
            e.BonusEn = string.Join('\n', s.BonusEn ?? []);
            e.BonusAr = string.Join('\n', s.BonusAr ?? []);
            e.Examples = string.Join('\n', s.Examples ?? []);
            e.ConstraintsEn = string.Join('\n', s.ConstraintsEn ?? []);
            e.ConstraintsAr = string.Join('\n', s.ConstraintsAr ?? []);
            e.ComplexityEn = s.ComplexityEn ?? "";
            e.ComplexityAr = s.ComplexityAr ?? "";
            e.SpokenAnswerEn = s.SpokenEn ?? "";
            e.SpokenAnswerAr = s.SpokenAr ?? "";
            e.Tags = s.Tags is { Count: > 0 } ? string.Join(',', s.Tags) : null;
            e.ReadingFileName = s.Reading?.File;
            e.ReadingSourceTopicId = s.Reading is null ? null : topics[s.Reading.SourceTopic].Id;
            e.ReadingQuestions = s.Reading is null ? null : JsonSerializer.Serialize(s.Reading.Questions, DeepLayerJson);
            if (s.Reading is not null)
            {
                // The file is read from snippets/practice/{key}.{ext}; every line reference must exist in it.
                var lineCount = e.Code?.Split('\n').Length
                    ?? throw new InvalidOperationException($"Code-reading drill '{s.Key}' has no file in snippets/practice");
                var bad = s.Reading.Questions.SelectMany(q => q.Lines).Where(l => l < 1 || l > lineCount).ToList();
                if (bad.Count > 0)
                    throw new InvalidOperationException($"Code-reading drill '{s.Key}' points at lines {string.Join(", ", bad)} of a {lineCount}-line file");
            }
        }
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Curated videos are synchronised: entries removed from videos.json are removed from the database.</summary>
    private async Task SyncCuratedVideosAsync(Dictionary<string, List<VideoSeed>> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var existing = await db.CuratedVideos.ToDictionaryAsync(v => (v.TopicId, v.VideoId), ct);
        var wanted = new HashSet<(int, string)>();
        foreach (var (slug, videos) in seeds)
        {
            var topicId = topics[slug].Id;
            var order = 0;
            foreach (var s in videos)
            {
                wanted.Add((topicId, s.VideoId));
                if (!existing.TryGetValue((topicId, s.VideoId), out var v))
                {
                    v = new CuratedVideo { TopicId = topicId, VideoId = s.VideoId, Title = s.Title };
                    db.CuratedVideos.Add(v);
                }
                v.Title = s.Title;
                v.ChannelTitle = s.Channel;
                v.Language = s.ParsedLanguage;
                v.DurationSeconds = s.DurationSeconds;
                v.Description = s.Description ?? "";
                v.Order = ++order;
            }
        }
        db.CuratedVideos.RemoveRange(existing.Where(e => !wanted.Contains(e.Key)).Select(e => e.Value));
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Project task videos are synchronised like curated topic videos.</summary>
    private async Task SyncProjectTaskVideosAsync(Dictionary<string, List<VideoSeed>> seeds, CancellationToken ct)
    {
        var taskIds = await db.ProjectTasks.ToDictionaryAsync(t => t.Key, t => t.Id, ct);
        var existing = await db.ProjectTaskVideos.ToDictionaryAsync(v => (v.ProjectTaskId, v.VideoId), ct);
        var wanted = new HashSet<(int, string)>();
        foreach (var (key, videos) in seeds)
        {
            var taskId = taskIds[key];
            var order = 0;
            foreach (var s in videos)
            {
                wanted.Add((taskId, s.VideoId));
                if (!existing.TryGetValue((taskId, s.VideoId), out var v))
                {
                    v = new ProjectTaskVideo { ProjectTaskId = taskId, VideoId = s.VideoId, Title = s.Title };
                    db.ProjectTaskVideos.Add(v);
                }
                v.Title = s.Title;
                v.ChannelTitle = s.Channel;
                v.Order = ++order;
            }
        }
        db.ProjectTaskVideos.RemoveRange(existing.Where(e => !wanted.Contains(e.Key)).Select(e => e.Value));
        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Quiz questions are synchronised by key. Users' attempts only store scores, so
    /// editing or removing a question never breaks someone's history.
    /// </summary>
    private async Task SyncQuizzesAsync(List<QuizSeed> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var existing = await db.QuizQuestions.ToDictionaryAsync(q => q.Key, ct);
        var order = new Dictionary<string, int>();
        foreach (var s in seeds)
        {
            if (!existing.TryGetValue(s.Key, out var q))
            {
                q = new QuizQuestion { Key = s.Key, QuestionEn = s.QuestionEn, QuestionAr = s.QuestionAr };
                db.QuizQuestions.Add(q);
            }
            q.TopicId = topics[s.Topic].Id;
            q.Order = order[s.Topic] = order.GetValueOrDefault(s.Topic) + 1;
            q.QuestionEn = s.QuestionEn;
            q.QuestionAr = s.QuestionAr;
            q.OptionsEn = s.OptionsEn;
            q.OptionsAr = s.OptionsAr;
            q.AnswerIndex = s.Answer;
            q.ExplanationEn = s.ExplanationEn;
            q.ExplanationAr = s.ExplanationAr;
        }
        var keys = seeds.Select(s => s.Key).ToHashSet();
        db.QuizQuestions.RemoveRange(existing.Values.Where(q => !keys.Contains(q.Key)));
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Lessons are synchronised by key; a lesson that leaves the seed files is removed.</summary>
    private async Task SyncTutorialsAsync(List<TutorialSeed> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var existing = await db.TopicLessons.ToDictionaryAsync(l => l.Key, ct);
        foreach (var tutorial in seeds)
        {
            var order = 0;
            foreach (var s in tutorial.Lessons)
            {
                if (!existing.TryGetValue(s.Key, out var lesson))
                {
                    lesson = new TopicLesson { Key = s.Key, TitleEn = s.TitleEn, TitleAr = s.TitleAr };
                    db.TopicLessons.Add(lesson);
                }
                lesson.TopicId = topics[tutorial.Topic].Id;
                lesson.Order = ++order;
                lesson.TitleEn = s.TitleEn;
                lesson.TitleAr = s.TitleAr;
                lesson.BodyEn = s.BodyEn;
                lesson.BodyAr = s.BodyAr;
                lesson.Code = s.Code;
                lesson.CodeLanguage = s.Code is null ? null : s.Language ?? "csharp";
                lesson.Output = s.Output;
            }
        }
        var keys = seeds.SelectMany(t => t.Lessons).Select(l => l.Key).ToHashSet();
        db.TopicLessons.RemoveRange(existing.Values.Where(l => !keys.Contains(l.Key)));
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Deeper layers are synchronised by topic; a topic that leaves SeedData/deeper loses its layer.</summary>
    private async Task SyncDeepLayersAsync(List<DeepLayerSeed> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var existing = await db.TopicDeepLayers.IgnoreQueryFilters().ToDictionaryAsync(l => l.TopicId, ct);
        var keep = new HashSet<int>();
        foreach (var s in seeds)
        {
            var topicId = topics[s.Topic].Id;
            keep.Add(topicId);
            var json = JsonSerializer.Serialize(s.ToContent(), DeepLayerJson);
            if (existing.TryGetValue(topicId, out var layer)) layer.ContentJson = json;
            else db.TopicDeepLayers.Add(new TopicDeepLayer { TopicId = topicId, ContentJson = json });
        }
        db.TopicDeepLayers.RemoveRange(existing.Values.Where(l => !keep.Contains(l.TopicId)));
        await db.SaveChangesAsync(ct);
    }

    /// <summary>How a deeper layer is stored: the API's own (camelCase) shape, so it can be served without remapping.</summary>
    public static readonly JsonSerializerOptions DeepLayerJson = new(JsonSerializerDefaults.Web);

    /// <summary>Project library entries and their steps are synchronised by key; anything that leaves the seed files is removed.</summary>
    private async Task SyncGuidedProjectsAsync(List<GuidedProjectSeed> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var projects = await db.GuidedProjects.ToDictionaryAsync(p => p.Key, ct);
        var steps = await db.GuidedProjectSteps.ToDictionaryAsync(s => s.Key, ct);
        static string Lines(List<string> items) => string.Join('\n', items);

        var order = 0;
        foreach (var s in seeds)
        {
            if (!projects.TryGetValue(s.Key, out var p))
            {
                p = new GuidedProject { Key = s.Key, TitleEn = s.TitleEn, TitleAr = s.TitleAr };
                db.GuidedProjects.Add(p);
            }
            p.Skill = s.Skill;
            p.Level = s.Level;
            p.Order = ++order;
            p.EstimatedHours = s.Hours;
            p.TitleEn = s.TitleEn;
            p.TitleAr = s.TitleAr;
            p.SummaryEn = s.SummaryEn;
            p.SummaryAr = s.SummaryAr;
            p.TechStack = s.TechStack;
            p.GoalsEn = Lines(s.GoalsEn);
            p.GoalsAr = Lines(s.GoalsAr);
            p.RequirementsEn = Lines(s.RequirementsEn);
            p.RequirementsAr = Lines(s.RequirementsAr);
            p.AcceptanceEn = Lines(s.AcceptanceEn);
            p.AcceptanceAr = Lines(s.AcceptanceAr);
            p.StretchEn = Lines(s.StretchEn);
            p.StretchAr = Lines(s.StretchAr);

            var stepOrder = 0;
            foreach (var st in s.Steps)
            {
                if (!steps.TryGetValue(st.Key, out var step))
                {
                    step = new GuidedProjectStep { Key = st.Key, TitleEn = st.TitleEn, TitleAr = st.TitleAr, Project = p };
                    db.GuidedProjectSteps.Add(step);
                }
                step.Project = p;
                step.Order = ++stepOrder;
                step.TitleEn = st.TitleEn;
                step.TitleAr = st.TitleAr;
                step.BodyEn = st.BodyEn;
                step.BodyAr = st.BodyAr;
                step.Code = st.Code;
                step.CodeLanguage = st.Code is null ? null : st.Language ?? "csharp";
                step.HintsEn = Lines(st.HintsEn);
                step.HintsAr = Lines(st.HintsAr);
            }
        }
        var stepKeys = seeds.SelectMany(p => p.Steps).Select(s => s.Key).ToHashSet();
        db.GuidedProjectSteps.RemoveRange(steps.Values.Where(s => !stepKeys.Contains(s.Key)));
        var projectKeys = seeds.Select(p => p.Key).ToHashSet();
        db.GuidedProjects.RemoveRange(projects.Values.Where(p => !projectKeys.Contains(p.Key)));
        await db.SaveChangesAsync(ct);

        // Topic links, now that every project has an id.
        var ids = await db.GuidedProjects.ToDictionaryAsync(p => p.Key, p => p.Id, ct);
        var wanted = seeds.SelectMany(s => (s.Topics ?? []).Select(slug => (ProjectId: ids[s.Key], TopicId: topics[slug].Id))).ToHashSet();
        var links = await db.GuidedProjectTopics.ToListAsync(ct);
        db.GuidedProjectTopics.RemoveRange(links.Where(l => !wanted.Contains((l.ProjectId, l.TopicId))));
        var have = links.Select(l => (l.ProjectId, l.TopicId)).ToHashSet();
        db.GuidedProjectTopics.AddRange(wanted.Where(w => !have.Contains(w)).Select(w => new GuidedProjectTopic { ProjectId = w.ProjectId, TopicId = w.TopicId }));
        await db.SaveChangesAsync(ct);
    }

    private async Task SeedInterviewsAsync(List<InterviewSeed> seeds, Dictionary<string, Topic> topics, CancellationToken ct)
    {
        var existing = await db.InterviewQuestions.ToDictionaryAsync(q => q.Key, ct);
        foreach (var s in seeds)
        {
            if (!existing.TryGetValue(s.Key, out var q))
            {
                q = new InterviewQuestion { Key = s.Key, QuestionEn = s.QuestionEn, QuestionAr = s.QuestionAr };
                db.InterviewQuestions.Add(q);
            }
            q.Category = s.Category;
            q.TopicId = topics[s.Topic].Id;
            q.Difficulty = s.Difficulty;
            q.QuestionEn = s.QuestionEn;
            q.QuestionAr = s.QuestionAr;
            q.AnswerEn = s.AnswerEn;
            q.AnswerAr = s.AnswerAr;
            q.ExampleCode = _snippets.Get("interviews", s.Key).Code;
            q.FollowUpEn = s.FollowUpEn;
            q.FollowUpAr = s.FollowUpAr;
        }
        await db.SaveChangesAsync(ct);
    }

    private async Task SeedLearningPathsAsync(List<LearningPathSeed> seeds, Dictionary<string, Phase> phases, CancellationToken ct)
    {
        if (seeds.Count == 0) return;
        var existing = await db.LearningPaths.Include(p => p.Phases)
            .Where(p => p.IsBuiltIn).ToDictionaryAsync(p => p.Slug, ct);

        foreach (var s in seeds)
        {
            if (!existing.TryGetValue(s.Slug, out var lp))
            {
                lp = new LearningPath { Slug = s.Slug, NameEn = s.NameEn, NameAr = s.NameAr, IsBuiltIn = true, IsPublic = true, CreatedAt = DateTime.UtcNow };
                db.LearningPaths.Add(lp);
            }
            lp.NameEn = s.NameEn;
            lp.NameAr = s.NameAr;
            lp.DescriptionEn = s.DescriptionEn;
            lp.DescriptionAr = s.DescriptionAr;
            lp.IconName = s.IconName;

            await db.SaveChangesAsync(ct);

            var existingPhases = lp.Phases.ToDictionary(pp => pp.PhaseId);
            var wantedPhaseIds = s.Phases
                .Where(phases.ContainsKey)
                .Select((slug, i) => (Id: phases[slug].Id, Order: i))
                .ToList();

            var wantedSet = wantedPhaseIds.Select(p => p.Id).ToHashSet();
            db.LearningPathPhases.RemoveRange(existingPhases.Values.Where(pp => !wantedSet.Contains(pp.PhaseId)));

            foreach (var (phaseId, order) in wantedPhaseIds)
            {
                if (existingPhases.TryGetValue(phaseId, out var pp))
                {
                    pp.SortOrder = order;
                }
                else
                {
                    db.LearningPathPhases.Add(new LearningPathPhase { LearningPathId = lp.Id, PhaseId = phaseId, SortOrder = order });
                }
            }
        }
        await db.SaveChangesAsync(ct);
    }
}

/// <summary>All seed files loaded into memory, plus integrity checks.</summary>
public class SeedContent
{
    public List<PhaseSeed> Phases { get; private init; } = [];
    /// <summary>Optional tracks.json: without it there are no roadmaps and every phase is shown, in order.</summary>
    public List<TrackSeed> Tracks { get; private init; } = [];
    public List<ResourceSeed> Resources { get; private init; } = [];
    public List<ProjectSeed> Projects { get; private init; } = [];
    public List<ChecklistSeed> Checklist { get; private init; } = [];
    public List<ExerciseSeed> Exercises { get; private init; } = [];
    public List<InterviewSeed> Interviews { get; private init; } = [];
    public Dictionary<string, List<VideoSeed>> Videos { get; private init; } = [];
    public Dictionary<string, List<VideoSeed>> TaskVideos { get; private init; } = [];
    public List<QuizSeed> Quizzes { get; private init; } = [];
    public List<TutorialSeed> Tutorials { get; private init; } = [];
    public List<DeepLayerSeed> DeepLayers { get; private init; } = [];
    public List<GuidedProjectSeed> GuidedProjects { get; private init; } = [];
    public MarketDemandSeed? MarketDemand { get; private init; }
    public List<SkillTagSeed> SkillTags { get; private init; } = [];
    public List<LearningPathSeed> LearningPaths { get; private init; } = [];

    public static SeedContent Load(string dir, JsonSerializerOptions options)
    {
        if (!Directory.Exists(dir))
            throw new DirectoryNotFoundException($"Seed directory not found: {dir}");

        T Read<T>(string path) =>
            JsonSerializer.Deserialize<T>(File.ReadAllText(path), options)
            ?? throw new InvalidDataException($"Seed file is empty: {path}");

        List<T> ReadAll<T>(string subDir) =>
            Directory.GetFiles(Path.Combine(dir, subDir), "*.json").Order()
                .SelectMany(f => Read<List<T>>(f)).ToList();

        return new SeedContent
        {
            Phases = Directory.GetFiles(Path.Combine(dir, "roadmap"), "*.json").Order()
                .Select(Read<PhaseSeed>).OrderBy(p => p.Order).ToList(),
            Tracks = File.Exists(Path.Combine(dir, "tracks.json")) ? Read<List<TrackSeed>>(Path.Combine(dir, "tracks.json")) : [],
            Resources = Read<List<ResourceSeed>>(Path.Combine(dir, "resources.json")),
            Projects = Read<List<ProjectSeed>>(Path.Combine(dir, "projects.json")),
            Checklist = Read<List<ChecklistSeed>>(Path.Combine(dir, "portfolio-checklist.json")),
            Exercises = ReadAll<ExerciseSeed>("practice"),
            Interviews = ReadAll<InterviewSeed>("interviews"),
            // Optional: without videos.json, topics simply have no curated videos.
            Videos = File.Exists(Path.Combine(dir, "videos.json"))
                ? Read<Dictionary<string, List<VideoSeed>>>(Path.Combine(dir, "videos.json"))
                : [],
            // Optional as well: project-videos.json is keyed by task key, quizzes/ holds one file per phase.
            TaskVideos = File.Exists(Path.Combine(dir, "project-videos.json"))
                ? Read<Dictionary<string, List<VideoSeed>>>(Path.Combine(dir, "project-videos.json"))
                : [],
            Quizzes = Directory.Exists(Path.Combine(dir, "quizzes")) ? ReadAll<QuizSeed>("quizzes") : [],
            Tutorials = Directory.Exists(Path.Combine(dir, "tutorials")) ? ReadAll<TutorialSeed>("tutorials") : [],
            DeepLayers = Directory.Exists(Path.Combine(dir, "deeper")) ? ReadAll<DeepLayerSeed>("deeper") : [],
            GuidedProjects = Directory.Exists(Path.Combine(dir, "guided-projects")) ? ReadAll<GuidedProjectSeed>("guided-projects") : [],
            // Optional: written by tools/market-research/analyze.mjs for the latest research run.
            MarketDemand = File.Exists(Path.Combine(dir, "market-demand.json"))
                ? Read<MarketDemandSeed>(Path.Combine(dir, "market-demand.json"))
                : null,
            // Optional: the job-ad skill tags and the topics that teach them (the market-gap report).
            SkillTags = File.Exists(Path.Combine(dir, "skill-tags.json"))
                ? Read<SkillTagsSeed>(Path.Combine(dir, "skill-tags.json")).Tags
                : [],
            LearningPaths = File.Exists(Path.Combine(dir, "learning-paths.json"))
                ? Read<List<LearningPathSeed>>(Path.Combine(dir, "learning-paths.json"))
                : [],
        };
    }

    /// <summary>The sample databases of the SQL runner (frontend/src/app/core/runners/sql-datasets.ts).</summary>
    public static readonly string[] SqlDatasets = ["shop", "hr", "school"];

    /// <summary>Fails fast with a clear message if a seed file references something that doesn't exist.</summary>
    public void Validate()
    {
        var errors = new List<string>();

        void Unique(IEnumerable<string> keys, string what)
        {
            foreach (var dup in keys.GroupBy(k => k).Where(g => g.Count() > 1))
                errors.Add($"Duplicate {what}: '{dup.Key}'");
        }

        var topicSlugs = Phases.SelectMany(p => p.Topics).Select(t => t.Slug).ToList();
        var topicSet = topicSlugs.ToHashSet();
        var phaseSet = Phases.Select(p => p.Slug).ToHashSet();

        Unique(Phases.Select(p => p.Slug), "phase slug");
        Unique(topicSlugs, "topic slug");
        Unique(Resources.Select(r => r.Key), "resource key");
        Unique(Resources.Select(r => r.Url), "resource url");
        Unique(Projects.Select(p => p.Slug), "project slug");
        Unique(Projects.SelectMany(p => p.Milestones).Select(m => m.Key), "milestone key");
        Unique(Projects.SelectMany(p => p.Milestones).SelectMany(m => m.Tasks).Select(t => t.Key), "task key");
        Unique(Checklist.Select(c => c.Key), "checklist key");
        Unique(Exercises.Select(e => e.Key), "exercise key");
        Unique(Interviews.Select(q => q.Key), "interview key");

        void Ref(string slug, string from)
        {
            if (!topicSet.Contains(slug)) errors.Add($"{from} references unknown topic '{slug}'");
        }

        // Learning sequence: a prerequisite must come earlier in the roadmap than the topic that needs it.
        var position = Phases.SelectMany(p => p.Topics.Select((t, i) => (t.Slug, Key: p.Order * 1000 + i)))
            .GroupBy(x => x.Slug).ToDictionary(g => g.Key, g => g.First().Key);
        foreach (var t in Phases.SelectMany(p => p.Topics))
        {
            if ((t.ObjectivesEn?.Count ?? 0) != (t.ObjectivesAr?.Count ?? 0))
                errors.Add($"Topic '{t.Slug}' has a different number of English and Arabic objectives");
            foreach (var pre in (t.Prerequisites ?? []).Where(position.ContainsKey))
                if (position[pre] > position[t.Slug])
                    errors.Add($"Topic '{t.Slug}' comes before its prerequisite '{pre}'");
        }
        foreach (var slug in MarketDemand?.Topics.Keys ?? Enumerable.Empty<string>()) Ref(slug, "market-demand.json");
        Unique(SkillTags.Select(t => t.Key), "skill tag key");
        foreach (var slug in SkillTags.SelectMany(t => t.Topics)) Ref(slug, "skill-tags.json");

        // Roadmaps: known phases, the same position for a shared phase everywhere (certificates say "Phase N"), and
        // every prerequisite inside each roadmap that holds the topic, or the topic could never be unlocked there.
        Unique(Tracks.Select(t => t.Slug), "roadmap slug");
        var phaseBySlug = Phases.ToDictionary(p => p.Slug);
        var positions = new Dictionary<string, (int Position, string Track)>();
        foreach (var track in Tracks)
        {
            Unique(track.Phases, $"phase in roadmap '{track.Slug}'");
            for (var i = 0; i < track.Phases.Count; i++)
            {
                var slug = track.Phases[i];
                if (!phaseSet.Contains(slug)) { errors.Add($"Roadmap '{track.Slug}' references unknown phase '{slug}'"); continue; }
                if (positions.TryGetValue(slug, out var seen) && seen.Position != i + 1)
                    errors.Add($"Phase '{slug}' is phase {seen.Position} in '{seen.Track}' but phase {i + 1} in '{track.Slug}'");
                positions.TryAdd(slug, (i + 1, track.Slug));
            }
            var inTrack = track.Phases.Where(phaseBySlug.ContainsKey).SelectMany(s => phaseBySlug[s].Topics).ToList();
            var inTrackSet = inTrack.Select(t => t.Slug).ToHashSet();
            foreach (var t in inTrack)
                foreach (var pre in (t.Prerequisites ?? []).Where(pre => !inTrackSet.Contains(pre)))
                    errors.Add($"Topic '{t.Slug}' in roadmap '{track.Slug}' needs '{pre}', which is not in that roadmap");
        }

        foreach (var t in Phases.SelectMany(p => p.Topics))
            foreach (var pre in t.Prerequisites ?? [])
            {
                Ref(pre, $"Topic '{t.Slug}'");
                if (pre == t.Slug) errors.Add($"Topic '{t.Slug}' lists itself as a prerequisite");
            }
        foreach (var r in Resources) foreach (var s in r.Topics) Ref(s, $"Resource '{r.Key}'");
        foreach (var p in Projects)
        {
            if (!phaseSet.Contains(p.StartAfterPhase)) errors.Add($"Project '{p.Slug}' references unknown phase '{p.StartAfterPhase}'");
            foreach (var t in p.Milestones.SelectMany(m => m.Tasks))
                foreach (var s in t.Topics) Ref(s, $"Task '{t.Key}'");
        }
        foreach (var e in Exercises)
        {
            Ref(e.Topic, $"Exercise '{e.Key}'");
            void SameLength(List<string>? en, List<string>? ar, string what)
            {
                if ((en?.Count ?? 0) != (ar?.Count ?? 0)) errors.Add($"Exercise '{e.Key}' has a different number of English and Arabic {what}");
            }
            SameLength(e.HintsEn, e.HintsAr, "hints");
            SameLength(e.RequirementsEn, e.RequirementsAr, "requirements");
            SameLength(e.AcceptanceEn, e.AcceptanceAr, "acceptance criteria");
            SameLength(e.BonusEn, e.BonusAr, "bonus items");
            SameLength(e.ConstraintsEn, e.ConstraintsAr, "constraints");
            foreach (var tag in e.Tags ?? [])
                if (!ExerciseTags.All.Contains(tag)) errors.Add($"Exercise '{e.Key}' has an unknown tag '{tag}': {string.Join(", ", ExerciseTags.All)}");
            if (e.Runner == ExerciseRunner.Sql && !SqlDatasets.Contains(e.Dataset ?? ""))
                errors.Add($"SQL exercise '{e.Key}' needs a dataset: {string.Join(", ", SqlDatasets)}");
            if (e.Type == ExerciseType.FullStack && (e.Technologies is not { Count: >= 2 } || e.AcceptanceEn is not { Count: > 0 }))
                errors.Add($"Full-stack challenge '{e.Key}' needs at least two technologies and acceptance criteria");
            if ((e.Type == ExerciseType.CodeReading) != (e.Reading is not null))
                errors.Add($"Exercise '{e.Key}': a code-reading drill needs a 'reading' block, and only code-reading drills have one");
            if (e.Reading is { } r)
            {
                Ref(r.SourceTopic, $"Code-reading drill '{e.Key}'");
                if (string.IsNullOrWhiteSpace(r.File) || r.File.Contains('/') || r.File.Contains('\\'))
                    errors.Add($"Code-reading drill '{e.Key}' needs a plain file name");
                if (!r.Questions.Select(q => q.Kind).SequenceEqual(ReadingQuestion.Kinds))
                    errors.Add($"Code-reading drill '{e.Key}' must ask the five questions in order: {string.Join(", ", ReadingQuestion.Kinds)}");
                foreach (var q in r.Questions)
                    if (new[] { q.QuestionEn, q.QuestionAr, q.AnswerEn, q.AnswerAr }.Any(string.IsNullOrWhiteSpace) || q.Lines.Count == 0)
                        errors.Add($"Code-reading drill '{e.Key}' has a '{q.Kind}' question without text, an answer or line references");
            }
        }
        foreach (var q in Interviews) Ref(q.Topic, $"Interview question '{q.Key}'");
        foreach (var (slug, videos) in Videos)
        {
            Ref(slug, "videos.json");
            Unique(videos.Select(v => v.VideoId), $"video in videos.json for '{slug}'");
            foreach (var v in videos)
            {
                try { _ = v.ParsedLanguage; _ = v.DurationSeconds; }
                catch (Exception ex) when (ex is InvalidDataException or FormatException) { errors.Add($"videos.json entry '{v.VideoId}' for '{slug}': {ex.Message}"); }
            }
            foreach (var v in videos.Where(v => !Services.YouTubeIds.IsValid(v.VideoId) || string.IsNullOrWhiteSpace(v.Title)))
                errors.Add($"videos.json entry for '{slug}' has an invalid video id or an empty title ('{v.VideoId}')");
        }

        var taskKeys = Projects.SelectMany(p => p.Milestones).SelectMany(m => m.Tasks).Select(t => t.Key).ToHashSet();
        foreach (var (key, videos) in TaskVideos)
        {
            if (!taskKeys.Contains(key)) errors.Add($"project-videos.json references unknown task '{key}'");
            Unique(videos.Select(v => v.VideoId), $"video in project-videos.json for '{key}'");
            foreach (var v in videos.Where(v => !Services.YouTubeIds.IsValid(v.VideoId) || string.IsNullOrWhiteSpace(v.Title)))
                errors.Add($"project-videos.json entry for '{key}' has an invalid video id or an empty title ('{v.VideoId}')");
        }

        Unique(Tutorials.SelectMany(t => t.Lessons).Select(l => l.Key), "lesson key");
        Unique(Tutorials.Select(t => t.Topic), "tutorial topic");
        foreach (var t in Tutorials)
        {
            Ref(t.Topic, $"Tutorial '{t.Topic}'");
            foreach (var l in t.Lessons.Where(l => string.IsNullOrWhiteSpace(l.TitleAr) || string.IsNullOrWhiteSpace(l.BodyEn) || string.IsNullOrWhiteSpace(l.BodyAr)))
                errors.Add($"Lesson '{l.Key}' needs a title and a body in both languages");
        }
        Unique(DeepLayers.Select(d => d.Topic), "deeper layer topic");
        foreach (var d in DeepLayers)
        {
            var where = $"Deeper layer '{d.Topic}'";
            Ref(d.Topic, where);
            if (d.Snippets.Count is < 6 or > 10) errors.Add($"{where} needs 6 to 10 snippets");
            if (d.Mistakes.Count != 3) errors.Add($"{where} needs exactly 3 mistakes");
            if (d.Questions.Count != 5) errors.Add($"{where} needs exactly 5 interview questions");
            if (d.Lab.Minutes is < 20 or > 30) errors.Add($"{where} lab must take 20 to 30 minutes");
            if (d.Lab.StepsEn.Count == 0 || d.Lab.StepsEn.Count != d.Lab.StepsAr.Count) errors.Add($"{where} lab needs the same steps in both languages");
            string[] texts = [d.ScenarioEn, d.ScenarioAr, d.SpokenEn, d.SpokenAr, d.Lab.TitleEn, d.Lab.TitleAr, d.Lab.GoalEn, d.Lab.GoalAr, d.Lab.DoneWhenEn, d.Lab.DoneWhenAr,
                .. d.Snippets.SelectMany(s => new[] { s.TitleEn, s.TitleAr, s.Code, s.Output, s.NoteEn, s.NoteAr }),
                .. d.Mistakes.SelectMany(m => new[] { m.TitleEn, m.TitleAr, m.Wrong, m.Right, m.WhyEn, m.WhyAr }),
                .. d.Questions.SelectMany(q => new[] { q.QuestionEn, q.QuestionAr, q.AnswerEn, q.AnswerAr })];
            if (texts.Any(string.IsNullOrWhiteSpace)) errors.Add($"{where} has an empty text");
        }
        Unique(GuidedProjects.Select(p => p.Key), "guided project key");
        Unique(GuidedProjects.SelectMany(p => p.Steps).Select(s => s.Key), "guided project step key");
        foreach (var p in GuidedProjects)
        {
            if (p.Level is not (Difficulty.Beginner or Difficulty.Intermediate or Difficulty.Advanced))
                errors.Add($"Guided project '{p.Key}' must be Beginner, Intermediate or Advanced");
            if (p.Steps.Count < 3) errors.Add($"Guided project '{p.Key}' needs at least three steps");
            foreach (var slug in p.Topics ?? []) Ref(slug, $"Guided project '{p.Key}'");
            if (string.IsNullOrWhiteSpace(p.TitleAr) || string.IsNullOrWhiteSpace(p.SummaryEn) || string.IsNullOrWhiteSpace(p.SummaryAr))
                errors.Add($"Guided project '{p.Key}' needs a title and a summary in both languages");
            foreach (var (en, ar, what) in new[] { (p.GoalsEn, p.GoalsAr, "goals"), (p.RequirementsEn, p.RequirementsAr, "requirements"),
                         (p.AcceptanceEn, p.AcceptanceAr, "acceptance criteria"), (p.StretchEn, p.StretchAr, "extra challenges") })
                if (en.Count != ar.Count) errors.Add($"Guided project '{p.Key}' has {en.Count} English and {ar.Count} Arabic {what}");
            foreach (var st in p.Steps)
            {
                if (string.IsNullOrWhiteSpace(st.TitleAr) || string.IsNullOrWhiteSpace(st.BodyEn) || string.IsNullOrWhiteSpace(st.BodyAr))
                    errors.Add($"Step '{st.Key}' needs a title and instructions in both languages");
                if (st.HintsEn.Count == 0 || st.HintsEn.Count != st.HintsAr.Count)
                    errors.Add($"Step '{st.Key}' needs at least one hint, with an Arabic text for each");
            }
        }
        Unique(Quizzes.Select(q => q.Key), "quiz key");
        foreach (var q in Quizzes)
        {
            Ref(q.Topic, $"Quiz question '{q.Key}'");
            if (q.OptionsEn.Count < 2 || q.OptionsEn.Count != q.OptionsAr.Count)
                errors.Add($"Quiz question '{q.Key}' needs at least two options, with an Arabic text for each");
            if (q.Answer < 0 || q.Answer >= q.OptionsEn.Count)
                errors.Add($"Quiz question '{q.Key}' has an answer index outside its options");
        }

        // A prerequisite cycle would make those topics impossible to recommend.
        var graph = Phases.SelectMany(p => p.Topics).ToDictionary(t => t.Slug, t => t.Prerequisites ?? []);
        var state = new Dictionary<string, int>(); // 1 = visiting, 2 = done
        bool HasCycle(string slug)
        {
            if (state.GetValueOrDefault(slug) == 1) return true;
            if (state.GetValueOrDefault(slug) == 2) return false;
            state[slug] = 1;
            if (graph.GetValueOrDefault(slug, []).Any(HasCycle)) return true;
            state[slug] = 2;
            return false;
        }
        foreach (var slug in graph.Keys.Where(HasCycle).Take(1))
            errors.Add($"Prerequisite cycle detected involving topic '{slug}'");

        if (errors.Count > 0)
            throw new InvalidDataException("Seed data is invalid:\n  " + string.Join("\n  ", errors));
    }
}
