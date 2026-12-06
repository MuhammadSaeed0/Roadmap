using System.Linq.Expressions;
using DevPath.Api.Data;
using DevPath.Api.DTOs;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

public class InterviewService(AppDbContext db, TimeProvider clock, ContentCache cache, InterviewExperienceService experiences)
{
    private record QuestionRow(int Id, string Key, InterviewCategory Category, int TopicId, Difficulty Difficulty,
        string QuestionEn, string QuestionAr, string AnswerEn, string AnswerAr, string? ExampleCode, string? FollowUpEn, string? FollowUpAr);
    private record TopicTitle(string TitleEn, string TitleAr);

    private static readonly Expression<Func<InterviewQuestion, InterviewQuestionDto>> Projection = q => new InterviewQuestionDto(
        q.Id, q.Key, q.Category, q.TopicId, q.Topic.TitleEn, q.Topic.TitleAr, q.Difficulty,
        q.QuestionEn, q.QuestionAr, q.AnswerEn, q.AnswerAr, q.ExampleCode, q.FollowUpEn, q.FollowUpAr,
        // ProgressRows holds at most the signed-in user's row (query filter).
        q.ProgressRows.Select(p => (InterviewRating?)p.Rating).FirstOrDefault(),
        q.ProgressRows.Select(p => p.TimesPracticed).FirstOrDefault(),
        q.ProgressRows.Select(p => (DateTime?)p.LastPracticedAt).FirstOrDefault());

    /// <summary>Every question of the roadmap (or of every roadmap when null) with the account's rating, in display order.</summary>
    private async Task<List<InterviewQuestionDto>> LoadAsync(IReadOnlySet<int>? roadmapTopics, CancellationToken ct)
    {
        // Enums are stored as strings, so ORDER BY in SQL would sort them alphabetically
        // ("Advanced" before "Beginner"). Sorting in memory uses the enum's declared order.
        // The questions, their topic titles and the account's ratings are read separately and joined here.
        // Joining them in SQL made the server request a memory grant sized for the long answer texts, which
        // on a memory-limited server (shared hosting) waited ~25 s; a plain scan of the questions needs none.
        // The questions and topic titles are catalogue content (cached); only the account's ratings are read per request.
        var topics = await cache.GetAsync("interview-topics", db.ShowDrafts, () => db.Topics.AsNoTracking()
            .ToDictionaryAsync(t => t.Id, t => new TopicTitle(t.TitleEn, t.TitleAr), CancellationToken.None));
        var progress = await db.InterviewProgress.AsNoTracking()
            .Select(p => new { p.QuestionId, p.Rating, p.TimesPracticed, p.LastPracticedAt })
            .ToDictionaryAsync(p => p.QuestionId, ct);
        var questions = (await cache.GetAsync("interview-questions", db.ShowDrafts, () => db.InterviewQuestions.AsNoTracking()
                .Select(q => new QuestionRow(q.Id, q.Key, q.Category, q.TopicId, q.Difficulty, q.QuestionEn, q.QuestionAr,
                    q.AnswerEn, q.AnswerAr, q.ExampleCode, q.FollowUpEn, q.FollowUpAr))
                .ToListAsync(CancellationToken.None)))
            .Where(q => roadmapTopics == null || roadmapTopics.Contains(q.TopicId))
            .ToList();
        var all = questions
            .Select(q =>
            {
                var topic = topics.GetValueOrDefault(q.TopicId);
                var p = progress.GetValueOrDefault(q.Id);
                return new InterviewQuestionDto(q.Id, q.Key, q.Category, q.TopicId, topic?.TitleEn ?? "", topic?.TitleAr ?? "", q.Difficulty,
                    q.QuestionEn, q.QuestionAr, q.AnswerEn, q.AnswerAr, q.ExampleCode, q.FollowUpEn, q.FollowUpAr,
                    p?.Rating, p?.TimesPracticed ?? 0, p?.LastPracticedAt);
            })
            .OrderBy(q => q.Category).ThenBy(q => q.Difficulty).ThenBy(q => q.Id)
            .ToList();
        return all;
    }

    private static List<InterviewCategoryStatsDto> Stats(List<InterviewQuestionDto> all) =>
        Enum.GetValues<InterviewCategory>()
            .Select(c => all.Where(q => q.Category == c).ToList())
            .Where(list => list.Count > 0)
            .Select(list => new InterviewCategoryStatsDto(list[0].Category, list.Count,
                list.Count(q => q.Rating == InterviewRating.Confident),
                list.Count(q => q.Rating == InterviewRating.Partial),
                list.Count(q => q.Rating == InterviewRating.NeedReview)))
            .ToList();

    private static bool HasRating(InterviewQuestionDto q, string? rating) => rating switch
    {
        null or "" => true,
        "unrated" => q.Rating == null,
        _ => Enum.TryParse<InterviewRating>(rating, true, out var r) && q.Rating == r
    };

    /// <summary>Every question in one response (about 1.3 MB). The /interviews page now uses the paged calls below.</summary>
    public async Task<InterviewListDto> ListAsync(InterviewCategory? category, int? topicId, string? rating, CancellationToken ct, IReadOnlySet<int>? roadmapTopics = null)
    {
        var all = await LoadAsync(roadmapTopics, ct);
        var filtered = all
            .Where(q => category == null || q.Category == category)
            .Where(q => topicId == null || q.TopicId == topicId)
            .Where(q => HasRating(q, rating))
            .ToList();
        return new InterviewListDto(filtered, Stats(all));
    }

    /// <summary>The category counters (questions and the account's ratings per category), without the questions.</summary>
    public async Task<IReadOnlyList<InterviewCategoryStatsDto>> CountsAsync(CancellationToken ct, IReadOnlySet<int>? roadmapTopics = null) =>
        Stats(await LoadAsync(roadmapTopics, ct));

    /// <summary>
    /// One page of questions matching the filters. The search looks in the question and its topic's title, in both
    /// languages, ignoring case. The first page also lists the topics of the chosen category (and rating) for the topic filter.
    /// </summary>
    public async Task<InterviewPageDto> PageAsync(InterviewPageQuery query, CancellationToken ct, IReadOnlySet<int>? roadmapTopics = null)
    {
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 50);
        var term = query.Q?.Trim();
        // "From the market": only questions that an administrator linked to a real, approved interview experience.
        var market = query.Market ? await experiences.ConfirmedQuestionIdsAsync(ct) : null;
        var inCategory = (await LoadAsync(roadmapTopics, ct))
            .Where(q => query.Category == null || q.Category == query.Category)
            .Where(q => HasRating(q, query.Rating))
            .Where(q => market == null || market.Contains(q.Id))
            .ToList();
        var matches = inCategory
            .Where(q => query.TopicId == null || q.TopicId == query.TopicId)
            .Where(q => query.Difficulty == null || q.Difficulty == query.Difficulty)
            .Where(q => string.IsNullOrEmpty(term) || new[] { q.QuestionEn, q.QuestionAr, q.TopicTitleEn, q.TopicTitleAr }
                .Any(text => text.Contains(term, StringComparison.OrdinalIgnoreCase)))
            .ToList();
        var topics = page == 1
            ? inCategory.GroupBy(q => q.TopicId)
                .Select(g => new InterviewTopicOptionDto(g.Key, g.First().TopicTitleEn, g.First().TopicTitleAr, g.Count()))
                .ToList()
            : null;
        return new InterviewPageDto(matches.Skip((page - 1) * size).Take(size).ToList(), page, size, matches.Count, topics);
    }

    /// <summary>Id, category and difficulty of every question, for the mock interview to choose from.</summary>
    public async Task<IReadOnlyList<InterviewBriefDto>> BriefAsync(CancellationToken ct, IReadOnlySet<int>? roadmapTopics = null) =>
        (await LoadAsync(roadmapTopics, ct)).Select(q => new InterviewBriefDto(q.Id, q.Category, q.Difficulty)).ToList();

    /// <summary>The questions with these ids, in the order asked (unknown ids are skipped). At most 50.</summary>
    public async Task<IReadOnlyList<InterviewQuestionDto>> ByIdsAsync(IReadOnlyList<int> ids, CancellationToken ct)
    {
        var byId = (await LoadAsync(null, ct)).ToDictionary(q => q.Id);
        return ids.Distinct().Take(50).Where(byId.ContainsKey).Select(id => byId[id]).ToList();
    }

    public async Task<InterviewQuestionDto> GetAsync(int id, CancellationToken ct) =>
        await db.InterviewQuestions.AsNoTracking().Where(q => q.Id == id).Select(Projection).SingleOrDefaultAsync(ct)
        ?? throw new NotFoundException("InterviewQuestion", id);

    public async Task<InterviewQuestionDto> RateAsync(int id, InterviewRating rating, CancellationToken ct)
    {
        if (!await db.InterviewQuestions.AnyAsync(q => q.Id == id, ct)) throw new NotFoundException("InterviewQuestion", id);

        var progress = await db.InterviewProgress.SingleOrDefaultAsync(p => p.QuestionId == id, ct);
        if (progress is null)
        {
            progress = new InterviewProgress { QuestionId = id };
            db.InterviewProgress.Add(progress);
        }
        progress.Rating = rating;
        progress.TimesPracticed++;
        progress.LastPracticedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);

        return await GetAsync(id, ct);
    }
}
