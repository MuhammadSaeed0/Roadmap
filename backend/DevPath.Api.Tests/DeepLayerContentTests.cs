using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using DevPath.Api.Data;
using DevPath.Api.Data.Seeding;
using DevPath.CodeRunner;
using Microsoft.CodeAnalysis;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// The «Deeper layer» of twelve topics (SeedData/deeper): a production scenario, 6–10 snippets that print exactly the
/// output shown, three wrong/right mistakes, a 20–30 minute lab, five interview answers and a 60-second explanation.
/// </summary>
public partial class DeepLayerContentTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly string Seed = Path.Combine(AppContext.BaseDirectory, "SeedData");

    public static readonly string[] Topics =
    [
        "cs-async-await", "linq-deferred-execution",
        "api-dependency-injection", "api-middleware",
        "ef-query-performance", "ef-n-plus-one", "ef-tracking",
        "sql-indexing", "sql-execution-plans",
        "ng-rxjs", "ng-signals",
        "fs-error-handling",
    ];

    /// <summary>
    /// The snippets use EF Core (SQLite and SQL Server), dependency injection and the ASP.NET Core pipeline, so the
    /// runner gets the framework and package assemblies the test process already loads (not the test framework's own).
    /// </summary>
    private static readonly CSharpRunner Runner = new(
        ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!).Split(Path.PathSeparator)
            .Where(p => Path.GetFileNameWithoutExtension(p) is var n && (n is "netstandard" or "mscorlib"
                || new[] { "System.", "Microsoft.Extensions.", "Microsoft.AspNetCore.", "Microsoft.EntityFrameworkCore", "Microsoft.Data.", "Microsoft.Net.Http.Headers" }.Any(n.StartsWith)))
            .Select(p => (MetadataReference)MetadataReference.CreateFromFile(p))
            .ToList());

    private static List<DeepLayerSeed> Layers() =>
        Directory.GetFiles(Path.Combine(Seed, "deeper"), "*.json").Order()
            .SelectMany(f => JsonSerializer.Deserialize<List<DeepLayerSeed>>(File.ReadAllText(f), Json)!).ToList();

    public static TheoryData<string> CSharpSnippets()
    {
        var data = new TheoryData<string>();
        foreach (var layer in Layers())
            for (var i = 0; i < layer.Snippets.Count; i++)
                if ((layer.Snippets[i].Language ?? "csharp") == "csharp") data.Add($"{layer.Topic}#{i + 1}");
        return data;
    }

    /// <summary>
    /// Every C# snippet compiles and prints exactly the output shown under it. With DEEP_LAYER_DUMP set to a folder,
    /// the real outputs are written there instead (how the outputs were filled in), and the test does not compare.
    /// </summary>
    [Theory, MemberData(nameof(CSharpSnippets))]
    public async Task Snippet_compiles_and_prints_the_output_shown(string id)
    {
        var (topic, index) = (id.Split('#')[0], int.Parse(id.Split('#')[1]));
        var snippet = Layers().Single(l => l.Topic == topic).Snippets[index - 1];
        var result = await Runner.RunAsync(new RunRequest([new SourceFile("Program.cs", snippet.Code)]));
        Assert.True(result.Compiled, string.Join("\n", result.Diagnostics.Where(d => d.Severity == "error").Select(d => $"{d.Line}: {d.Message}")));
        var output = result.Output.Replace("\r\n", "\n").TrimEnd('\n');
        if (result.Exception is not null) output += (output.Length > 0 ? "\n" : "") + "Unhandled exception. " + result.Exception.Split('\n')[0];

        var dump = Environment.GetEnvironmentVariable("DEEP_LAYER_DUMP");
        if (!string.IsNullOrEmpty(dump))
        {
            File.WriteAllText(Path.Combine(dump, $"{topic}-{index}.txt"), output);
            return;
        }
        Assert.Equal(snippet.Output, output);
    }

    [Fact]
    public void Exactly_the_twelve_topics_have_a_deeper_layer()
    {
        Assert.Equal(Topics.Order(), Layers().Select(l => l.Topic).Order());
    }

    [Fact]
    public void Every_layer_has_the_parts_the_section_shows()
    {
        foreach (var l in Layers())
        {
            Assert.InRange(l.Snippets.Count, 6, 10);
            Assert.Equal(3, l.Mistakes.Count);
            Assert.Equal(5, l.Questions.Count);
            Assert.InRange(l.Lab.Minutes, 20, 30);
            Assert.InRange(l.Lab.StepsEn.Count, 4, 8);
            Assert.Equal(l.Lab.StepsEn.Count, l.Lab.StepsAr.Count);
            // A 60-second explanation: about 130–150 spoken words a minute.
            Assert.InRange(Words(l.SpokenEn), 120, 180);
            Assert.InRange(Words(l.SpokenAr), 85, 150);
            Assert.InRange(Words(l.ScenarioEn), 50, 140);
            Assert.All(l.Snippets, s => Assert.DoesNotContain("TODO", s.Output));
            Assert.All(l.Mistakes, m => Assert.NotEqual(m.Wrong, m.Right));
        }
    }

    private static int Words(string text) => WordRegex().Matches(text).Count;

    [GeneratedRegex(@"[\p{L}\p{N}][\p{L}\p{N}'’+#.-]*")]
    private static partial Regex WordRegex();

    [Fact]
    public async Task The_api_serves_the_layer_of_the_twelve_topics_only()
    {
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            Assert.Equal(Topics.Order(), (await db.TopicDeepLayers.Select(l => l.Topic.Slug).ToListAsync()).Order());
        }
        var client = await factory.CreateUserClientAsync();
        int IdOf(string slug)
        {
            using var scope = factory.Services.CreateScope();
            return scope.ServiceProvider.GetRequiredService<AppDbContext>().Topics.Single(t => t.Slug == slug).Id;
        }

        var withLayer = IdOf("ef-n-plus-one");
        var topic = await client.GetFromJsonAsync<JsonObject>($"/api/topics/{withLayer}");
        Assert.True(topic!["hasDeepLayer"]!.GetValue<bool>());
        var layer = await client.GetFromJsonAsync<JsonObject>($"/api/topics/{withLayer}/deeper");
        Assert.False(string.IsNullOrWhiteSpace(layer!["scenarioAr"]!.GetValue<string>()));
        Assert.Equal(5, layer["questions"]!.AsArray().Count);
        Assert.NotNull(layer["lab"]!["stepsAr"]);

        var without = IdOf("cs-variables-types");
        Assert.False((await client.GetFromJsonAsync<JsonObject>($"/api/topics/{without}"))!["hasDeepLayer"]!.GetValue<bool>());
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/topics/{without}/deeper")).StatusCode);
    }
}
