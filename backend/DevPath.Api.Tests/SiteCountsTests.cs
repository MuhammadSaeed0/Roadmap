using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace DevPath.Api.Tests;

/// <summary>
/// The marketing copy, the welcome tour, the README and the launch posts quote how many phases and topics the .NET
/// roadmap has. They are plain text, so nothing updates them; this test fails when a content change leaves them behind.
/// </summary>
public partial class SiteCountsTests
{
    private static readonly string Seed = Path.Combine(AppContext.BaseDirectory, "SeedData");

    /// <summary>Files with counts, relative to the repository root.</summary>
    private static readonly string[] Files =
    [
        "frontend/src/app/features/marketing/marketing.content.ts",
        "frontend/src/app/core/tour/tour-content.ar.ts",
        "frontend/src/app/core/tour/tour-content.en.ts",
        "README.md",
        "docs/launch/growth-plan.md",
        "docs/launch/facebook-post.txt",
    ];

    private static string RepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "DevPath.slnx"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("Repository root (DevPath.slnx) not found.");
    }

    /// <summary>Phases and topics of the published .NET roadmap, straight from the seed files.</summary>
    private static (int Phases, int Topics) DotnetRoadmap()
    {
        var phases = Directory.GetFiles(Path.Combine(Seed, "roadmap"), "*.json")
            .Select(f => JsonNode.Parse(File.ReadAllText(f))!)
            .ToDictionary(p => p["slug"]!.GetValue<string>());
        var track = JsonNode.Parse(File.ReadAllText(Path.Combine(Seed, "tracks.json")))!.AsArray()
            .Single(t => t!["slug"]!.GetValue<string>() == "dotnet-fullstack")!;
        var slugs = track["phases"]!.AsArray().Select(s => s!.GetValue<string>()).ToList();
        return (slugs.Count, slugs.Sum(s => phases[s]["topics"]!.AsArray().Count));
    }

    // "15 phases and 171 topics", "15 phases, 171 topics", "15 مرحلة و171 موضوعًا", "‏15 مرحلة و 171 موضوع"
    [GeneratedRegex(@"(\d+) phases(?: and|,) (\d+) topics|(\d+) مرحلة و ?(\d+) موضوع")]
    private static partial Regex PhasesAndTopics();

    // A topic count on its own: "171 topics", "171 موضوعًا", "الـ 171 ليه"
    [GeneratedRegex(@"\b(\d{3}) (?:topics|موضوع)|الـ (\d{3}) ليه")]
    private static partial Regex TopicsAlone();

    // The .NET roadmap's phase count in the tour: "roadmap of 15 phases", "15 phases in order", "من 15 مرحلة، تبني"
    [GeneratedRegex(@"roadmap of (\d+) phases, each|as (\d+) phases in order|من (\d+) مرحلة، تبني|في (\d+) مرحلة مرتّبة")]
    private static partial Regex TourPhases();

    [Fact]
    public void Site_copy_quotes_the_current_phase_and_topic_counts()
    {
        var (phases, topics) = DotnetRoadmap();
        var root = RepoRoot();
        var problems = new List<string>();
        var found = 0;

        foreach (var file in Files)
        {
            var text = File.ReadAllText(Path.Combine(root, file));
            foreach (Match m in PhasesAndTopics().Matches(text))
            {
                found++;
                var p = int.Parse(m.Groups[1].Success ? m.Groups[1].Value : m.Groups[3].Value);
                var t = int.Parse(m.Groups[2].Success ? m.Groups[2].Value : m.Groups[4].Value);
                if (p != phases || t != topics) problems.Add($"{file}: \"{m.Value}\" (now {phases} phases, {topics} topics)");
            }
            foreach (Match m in TopicsAlone().Matches(text))
            {
                found++;
                var t = int.Parse(m.Groups[1].Success ? m.Groups[1].Value : m.Groups[2].Value);
                if (t != topics) problems.Add($"{file}: \"{m.Value}\" (now {topics} topics)");
            }
            foreach (Match m in TourPhases().Matches(text))
            {
                found++;
                var p = int.Parse(m.Groups.Values.Skip(1).First(g => g.Success).Value);
                if (p != phases) problems.Add($"{file}: \"{m.Value}\" (now {phases} phases)");
            }
        }

        Assert.True(found >= 15, $"only {found} counts found; did the wording change?");
        Assert.Empty(problems);
    }
}
