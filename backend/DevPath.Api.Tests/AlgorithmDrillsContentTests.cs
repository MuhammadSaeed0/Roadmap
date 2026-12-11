using System.Net.Http.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using DevPath.Api.Data;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// Twenty C# algorithm drills in the Practice Lab, framed by one Professional-phase topic. Each drill has examples,
/// constraints, two hints, 5–8 hidden checks for the in-browser runner, a reference solution, a complexity note and a
/// 60-second spoken answer; the complexity and the spoken answer stay hidden until the solution is revealed.
/// </summary>
public partial class AlgorithmDrillsContentTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Topic = "pro-algorithm-interviews";

    /// <summary>The required order: 2 warm-ups, 5 hashing, 4 two pointers, 3 sliding window, 2 stacks, 2 sorting and search, 1 linked list, 1 recursion.</summary>
    private static readonly (string Pattern, string[] Keys)[] Groups =
    [
        ("arrays and strings", ["drill-missing-number", "drill-compress-string"]),
        ("hash maps and sets", ["drill-contains-duplicate", "drill-ransom-note", "drill-isomorphic-strings", "drill-longest-consecutive", "drill-subarray-sum-k"]),
        ("two pointers", ["drill-move-zeroes", "drill-squares-sorted", "drill-container-most-water", "drill-three-sum"]),
        ("sliding window", ["drill-max-window-sum", "drill-min-subarray-len", "drill-longest-ones-flips"]),
        ("stacks and queues", ["drill-eval-rpn", "drill-daily-temperatures"]),
        ("sorting and binary search", ["drill-merge-intervals", "drill-search-rotated"]),
        ("linked lists or trees", ["drill-reverse-linked-list"]),
        ("recursion", ["drill-subsets"]),
    ];

    private static readonly string[] Keys = Groups.SelectMany(g => g.Keys).ToArray();

    /// <summary>The algorithm challenges that were there before; the drills must not repeat them.</summary>
    private static readonly string[] Existing =
    [
        "algo-two-sum", "algo-fizzbuzz", "algo-palindrome", "algo-reverse-words", "algo-anagrams", "algo-balanced-brackets",
        "algo-binary-search", "algo-merge-sorted", "algo-first-unique-char", "algo-max-subarray", "algo-longest-unique-substring",
        "algo-top-k-frequent", "algo-group-anagrams", "algo-lru-cache",
    ];

    private async Task<T> DbAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        using var scope = factory.Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private static int Words(string text) => text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;

    [GeneratedRegex(@"\[Test\(")]
    private static partial Regex TestAttribute();

    [Fact]
    public async Task Twenty_drills_come_in_the_required_order_with_everything_a_drill_needs()
    {
        Assert.Equal(20, Keys.Length);
        Assert.Equal([2, 5, 4, 3, 2, 2, 1, 1], Groups.Select(g => g.Keys.Length));
        Assert.Empty(Keys.Intersect(Existing));

        var drills = await DbAsync(db => db.PracticeExercises.Where(e => e.Tags != null && e.Tags.Contains(ExerciseTags.Algorithms))
            .OrderBy(e => e.Id).Select(e => new { e, Topic = e.Topic.Slug }).ToListAsync());
        Assert.Equal(Keys, drills.Select(d => d.e.Key));
        Assert.All(Existing, k => Assert.DoesNotContain(k, drills.Select(d => d.e.Key)));

        var previous = Difficulty.Beginner;
        foreach (var (d, topic) in drills.Select(x => (x.e, x.Topic)))
        {
            Assert.Equal(Topic, topic);
            Assert.Equal(ExerciseType.Challenge, d.Type);
            Assert.Equal(ExerciseRunner.CSharp, d.Runner);
            Assert.Equal(["algorithms", "interview-prep"], d.Tags!.Split(','));
            // /practice lists a topic's exercises by difficulty, so the order above only holds if it never goes down.
            Assert.True(d.Difficulty >= previous, $"{d.Key} is easier than the drill before it");
            previous = d.Difficulty;

            Assert.Equal(2, d.HintsEn.Split('\n').Length);
            Assert.Equal(2, d.HintsAr.Split('\n').Length);
            Assert.InRange(d.Examples.Split('\n').Length, 2, 3);
            Assert.NotEmpty(d.ConstraintsEn);
            Assert.Equal(d.ConstraintsEn.Split('\n').Length, d.ConstraintsAr.Split('\n').Length);
            Assert.NotEmpty(d.SolutionEn);
            Assert.NotEmpty(d.ComplexityEn);
            Assert.NotEmpty(d.ComplexityAr);
            Assert.Contains("O(", d.ComplexityEn);
            // About 60 seconds read out loud.
            Assert.InRange(Words(d.SpokenAnswerEn), 120, 180);
            Assert.InRange(Words(d.SpokenAnswerAr), 85, 150);

            Assert.InRange(TestAttribute().Matches(d.Tests ?? "").Count, 5, 8);
            Assert.Contains("Solution.cs", d.StarterFiles);
            Assert.Contains("Program.cs", d.StarterFiles);
            Assert.Contains("Solution.cs", d.SolutionFiles);
        }
    }

    [Fact]
    public async Task The_topic_is_in_the_professional_phase_and_lists_every_drill()
    {
        var topic = await DbAsync(db => db.Topics.Where(t => t.Slug == Topic).Select(t => new { t.Id, Phase = t.Phase.Slug }).SingleAsync());
        Assert.Equal("professional-skills", topic.Phase);

        var client = await factory.CreateUserClientAsync();
        var detail = JsonNode.Parse(await client.GetStringAsync($"/api/topics/{topic.Id}"))!;
        var ids = await DbAsync(db => db.PracticeExercises.Where(e => Keys.Contains(e.Key)).Select(e => e.Id).ToListAsync());
        var listed = detail["exercises"]!.AsArray().Select(e => e!["id"]!.GetValue<int>()).ToList();
        Assert.Equal(20, ids.Count);
        Assert.Superset(ids.ToHashSet(), listed.ToHashSet());
    }

    [Fact]
    public async Task Practice_lists_the_drills_with_their_labels_and_filters_by_tag()
    {
        var client = await factory.CreateUserClientAsync();
        var all = JsonNode.Parse(await client.GetStringAsync("/api/practice"))!;
        var drills = all["exercises"]!.AsArray().Where(e => Keys.Contains(e!["key"]!.GetValue<string>())).ToList();
        Assert.Equal(20, drills.Count);
        Assert.All(drills, e => Assert.Equal(["algorithms", "interview-prep"], e!["tags"]!.AsArray().Select(t => t!.GetValue<string>())));

        var tagged = JsonNode.Parse(await client.GetStringAsync("/api/practice?tag=algorithms"))!;
        Assert.Equal(Keys.Order(), tagged["exercises"]!.AsArray().Select(e => e!["key"]!.GetValue<string>()).Order());
        // The total is counted from the data (the learner's roadmap), so it moves by itself when exercises are added.
        Assert.Equal(302, all["total"]!.GetValue<int>()); // the .NET roadmap: 272 before the drills, 292 before the code-reading drills
        Assert.Equal(await DbAsync(db => db.PracticeExercises.CountAsync(e => db.TrackPhases.Any(tp => tp.PhaseId == e.Topic.PhaseId && tp.Track.Slug == "dotnet-fullstack"))),
            all["total"]!.GetValue<int>());
    }

    [Fact]
    public async Task Hints_open_in_order_and_the_complexity_and_spoken_answer_wait_for_the_solution()
    {
        var client = await factory.CreateUserClientAsync();
        var drill = await DbAsync(db => db.PracticeExercises.Where(e => e.Key == "drill-ransom-note")
            .Select(e => new { e.Id, e.HintsEn, e.ComplexityEn, e.SpokenAnswerEn }).SingleAsync());

        var detail = JsonNode.Parse(await client.GetStringAsync($"/api/practice/{drill.Id}"))!;
        Assert.Equal(3, detail["examples"]!.AsArray().Count);
        Assert.Equal(2, detail["constraintsEn"]!.AsArray().Count);
        Assert.Null(detail["complexityEn"]);
        Assert.Null(detail["spokenAnswerEn"]);
        Assert.Equal(2, detail["hintCount"]!.GetValue<int>());
        Assert.Empty(detail["revealedHintsEn"]!.AsArray());

        var hints = drill.HintsEn.Split('\n');
        var first = JsonNode.Parse(await (await client.PostAsync($"/api/practice/{drill.Id}/hints", null)).Content.ReadAsStringAsync())!;
        Assert.Equal([hints[0]], first["revealedHintsEn"]!.AsArray().Select(h => h!.GetValue<string>()));
        var second = JsonNode.Parse(await (await client.PostAsync($"/api/practice/{drill.Id}/hints", null)).Content.ReadAsStringAsync())!;
        Assert.Equal(hints, second["revealedHintsEn"]!.AsArray().Select(h => h!.GetValue<string>()));

        (await client.PutAsJsonAsync($"/api/practice/{drill.Id}/attempt", new { answer = "Count the magazine letters, then spend them." })).EnsureSuccessStatusCode();
        var solved = JsonNode.Parse(await (await client.PostAsync($"/api/practice/{drill.Id}/solution", null)).Content.ReadAsStringAsync())!;
        Assert.Equal(drill.ComplexityEn, solved["complexityEn"]!.GetValue<string>());
        Assert.Equal(drill.SpokenAnswerEn, solved["spokenAnswerEn"]!.GetValue<string>());
        Assert.NotNull(solved["solutionFiles"]);
    }

    [Fact]
    public async Task A_passing_run_completes_a_drill_like_any_other_exercise()
    {
        var client = await factory.CreateUserClientAsync();
        var id = await DbAsync(db => db.PracticeExercises.Where(e => e.Key == "drill-missing-number").Select(e => e.Id).SingleAsync());

        var failed = JsonNode.Parse(await (await client.PostAsJsonAsync($"/api/practice/{id}/submissions",
            new { files = new[] { new { path = "Solution.cs", content = "// wrong" } }, passed = 4, total = 6 })).Content.ReadAsStringAsync())!;
        Assert.NotEqual("Completed", failed["summary"]!["status"]!.GetValue<string>());

        var passed = JsonNode.Parse(await (await client.PostAsJsonAsync($"/api/practice/{id}/submissions",
            new { files = new[] { new { path = "Solution.cs", content = "// right" } }, passed = 6, total = 6 })).Content.ReadAsStringAsync())!;
        Assert.Equal("Completed", passed["summary"]!["status"]!.GetValue<string>());
    }
}
