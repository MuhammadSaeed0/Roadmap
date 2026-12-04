using System.Globalization;
using System.Text.Json;
using DevPath.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

/// <summary>
/// The site's numbers, counted from the database: the one place the front page, the meta description and the link
/// preview take them from, so they always agree. They count the published roadmap (the first published track): its
/// phases, its topics, and the exercises, videos, interview questions and projects of those topics.
/// </summary>
/// <param name="Challenges">Exercises with automatic checks (tests that run the learner's code).</param>
/// <param name="Projects">Main projects plus library (guided) projects.</param>
public sealed record SiteStatsDto(int Phases, int Topics, int Exercises, int Challenges, int Projects, int InterviewQuestions, int Videos)
{
    /// <summary>Fills {phases}, {topics}, {exercises}, {challenges}, {projects}, {interviews} and {videos} in a text.</summary>
    public string Fill(string text) => text
        .Replace("{phases}", N(Phases)).Replace("{topics}", N(Topics)).Replace("{exercises}", N(Exercises))
        .Replace("{challenges}", N(Challenges)).Replace("{projects}", N(Projects))
        .Replace("{interviews}", N(InterviewQuestions)).Replace("{videos}", N(Videos));

    private static string N(int n) => n.ToString(CultureInfo.InvariantCulture);
}

/// <summary>Counts the numbers once and keeps them with the other catalogue content (cleared when content changes).</summary>
public class SiteStatsService(AppDbContext db, ContentCache cache, ILogger<SiteStatsService> log)
{
    /// <summary>The numbers, or null when the database can't be read (pages then use wording without numbers).</summary>
    public async Task<SiteStatsDto?> TryGetAsync()
    {
        try { return await GetAsync(); }
        catch (Exception e)
        {
            log.LogWarning(e, "Site numbers unavailable");
            return null;
        }
    }

    public Task<SiteStatsDto> GetAsync() => cache.GetAsync("site-stats", false, LoadAsync);

    // Query filters are ignored so the result is the same whoever's request loads it (drafts never count: only the
    // published roadmap's phases do).
    private async Task<SiteStatsDto> LoadAsync()
    {
        var track = await db.Tracks.IgnoreQueryFilters().AsNoTracking().Where(t => t.IsPublished)
            .OrderBy(t => t.Order).Select(t => (int?)t.Id).FirstOrDefaultAsync();
        if (track is null) return new SiteStatsDto(0, 0, 0, 0, 0, 0, 0);

        var phases = await db.TrackPhases.IgnoreQueryFilters().AsNoTracking()
            .Where(tp => tp.TrackId == track).Select(tp => tp.PhaseId).ToListAsync();
        var topics = await db.Topics.IgnoreQueryFilters().AsNoTracking()
            .Where(t => phases.Contains(t.PhaseId)).Select(t => t.Id).ToListAsync();

        var exercises = await db.PracticeExercises.IgnoreQueryFilters().AsNoTracking()
            .Where(e => topics.Contains(e.TopicId)).Select(e => e.Tests != null && e.Tests != "").ToListAsync();
        var videos = await db.CuratedVideos.IgnoreQueryFilters().CountAsync(v => topics.Contains(v.TopicId));
        var interviews = await db.InterviewQuestions.IgnoreQueryFilters().CountAsync(q => topics.Contains(q.TopicId));
        var mainProjects = await db.Projects.IgnoreQueryFilters().CountAsync(p => phases.Contains(p.StartAfterPhaseId));
        var libraryProjects = await db.GuidedProjectTopics.IgnoreQueryFilters()
            .Where(g => topics.Contains(g.TopicId)).Select(g => g.ProjectId).Distinct().CountAsync();

        return new SiteStatsDto(phases.Count, topics.Count, exercises.Count, exercises.Count(checks => checks),
            mainProjects + libraryProjects, interviews, videos);
    }

    /// <summary>
    /// Writes the numbers into index.html as JSON (&lt;script id="site-stats"&gt;), so the front page shows them without a
    /// request of its own. The app reads them in core/site-stats.service.ts.
    /// </summary>
    public static string Render(string indexHtml, SiteStatsDto? stats)
    {
        if (stats is null) return indexHtml;
        var json = JsonSerializer.Serialize(stats, JsonSerializerOptions.Web);
        var script = $"<script type=\"application/json\" id=\"site-stats\">{json}</script>";
        var headEnd = indexHtml.IndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        return headEnd >= 0 ? indexHtml.Insert(headEnd, script) : indexHtml;
    }
}
