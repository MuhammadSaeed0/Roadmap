using DevPath.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

/// <summary>
/// A phase's study minutes split into reading, practice, project work and review. The four parts always add up to the
/// sum of the phase's topic minutes, which is the phase total the roadmap already shows. The page turns minutes into
/// hours (see phase-hours.ts), so the rounding can keep the parts, the phases and the site total in step.
/// </summary>
public record PhaseTimeDto(int Reading, int Practice, int Project, int Review)
{
    public int Total => Reading + Practice + Project + Review;
}

/// <summary>What the split of one topic depends on: its minutes, its exercises and whether a main project uses it.</summary>
public record TopicTimeInput(int PhaseId, int Minutes, int Exercises, bool InProject);

/// <summary>
/// Splits each topic's estimated minutes by what the topic offers, then adds the topics of a phase together:
/// review is 15% of every topic (its quiz and flashcards); practice is 20% for a topic with one exercise, plus 5% per
/// further exercise, up to 40%; project work is 25% of a topic a main project's task uses; reading is the rest.
/// </summary>
public static class PhaseTimeCalculator
{
    public const double ReviewShare = 0.15;
    public const double ProjectShare = 0.25;

    public static double PracticeShare(int exercises) =>
        exercises <= 0 ? 0 : Math.Min(0.40, 0.20 + 0.05 * (exercises - 1));

    public static PhaseTimeDto Split(TopicTimeInput topic)
    {
        var minutes = Math.Max(0, topic.Minutes);
        var review = (int)Math.Round(minutes * ReviewShare, MidpointRounding.AwayFromZero);
        var practice = (int)Math.Round(minutes * PracticeShare(topic.Exercises), MidpointRounding.AwayFromZero);
        var project = topic.InProject ? (int)Math.Round(minutes * ProjectShare, MidpointRounding.AwayFromZero) : 0;
        return new PhaseTimeDto(minutes - review - practice - project, practice, project, review);
    }

    public static PhaseTimeDto Sum(IEnumerable<PhaseTimeDto> parts) => parts.Aggregate(
        new PhaseTimeDto(0, 0, 0, 0),
        (a, b) => new PhaseTimeDto(a.Reading + b.Reading, a.Practice + b.Practice, a.Project + b.Project, a.Review + b.Review));

    public static IReadOnlyDictionary<int, PhaseTimeDto> ByPhase(IEnumerable<TopicTimeInput> topics) =>
        topics.GroupBy(t => t.PhaseId).ToDictionary(g => g.Key, g => Sum(g.Select(Split)));
}

/// <summary>Loads the split for every phase once per process (it depends on seeded content only).</summary>
public class PhaseTimeService(AppDbContext db, ContentCache cache)
{
    private static readonly PhaseTimeDto Empty = new(0, 0, 0, 0);

    public async Task<IReadOnlyDictionary<int, PhaseTimeDto>> GetAsync() =>
        await cache.GetAsync("phase-time", db.ShowDrafts, async () =>
        {
            var exercises = (await db.PracticeExercises.AsNoTracking().Select(e => e.TopicId).ToListAsync())
                .GroupBy(id => id).ToDictionary(g => g.Key, g => g.Count());
            var inProject = (await db.ProjectTaskTopics.AsNoTracking().Select(l => l.TopicId).Distinct().ToListAsync()).ToHashSet();
            var topics = await db.Topics.AsNoTracking().Select(t => new { t.Id, t.PhaseId, t.EstimatedMinutes }).ToListAsync();
            return (IReadOnlyDictionary<int, PhaseTimeDto>)PhaseTimeCalculator.ByPhase(topics.Select(t =>
                new TopicTimeInput(t.PhaseId, t.EstimatedMinutes, exercises.GetValueOrDefault(t.Id), inProject.Contains(t.Id))));
        });

    public static PhaseTimeDto For(IReadOnlyDictionary<int, PhaseTimeDto> all, int phaseId) => all.GetValueOrDefault(phaseId, Empty);
}
