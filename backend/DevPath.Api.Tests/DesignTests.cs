using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Services;
using Microsoft.Extensions.DependencyInjection;

namespace DevPath.Api.Tests;

/// <summary>
/// The site design studio: only the main administrator may read, save, publish or reset designs; every value is
/// validated because it ends up as CSS in index.html; one version is live at a time and earlier ones can be restored.
/// This class has its own database, so a published design can't reach other tests.
/// </summary>
public class DesignTests(DesignTests.Factory factory) : IClassFixture<DesignTests.Factory>
{
    public class Factory : ApiFactory;

    private static readonly object Journey = new
    {
        concept = "journey", nav = "sidebar", hero = "map", dashboard = "timeline", radius = 14, skins = false,
        light = new Dictionary<string, string> { ["accent"] = "#C2410C", ["bg"] = "#f7f7f4" },
        dark = new Dictionary<string, string> { ["accent"] = "#fb8a4c" },
        sections = new object[] { new { id = "facts", visible = true }, new { id = "final", visible = false } },
    };

    private static async Task<JsonNode> Json(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        return JsonNode.Parse(await response.Content.ReadAsStringAsync())!;
    }

    [Fact]
    public async Task Only_the_main_administrator_can_use_the_studio()
    {
        var (admin, _) = await factory.CreateAdminClientAsync();
        var learner = await factory.CreateUserClientAsync();
        var anonymous = factory.CreateClient();
        var owner = await factory.CreateOwnerClientAsync();
        var created = await Json(await owner.PostAsJsonAsync("/api/design/versions", new { name = "Mine", config = Journey }));
        var id = created["id"]!.GetValue<int>();

        foreach (var (client, status) in new[] { (admin, HttpStatusCode.Forbidden), (learner, HttpStatusCode.Forbidden), (anonymous, HttpStatusCode.Unauthorized) })
        {
            Assert.Equal(status, (await client.GetAsync("/api/design/versions")).StatusCode);
            Assert.Equal(status, (await client.GetAsync($"/api/design/versions/{id}")).StatusCode);
            Assert.Equal(status, (await client.PostAsJsonAsync("/api/design/versions", new { name = "x", config = Journey })).StatusCode);
            Assert.Equal(status, (await client.PutAsJsonAsync($"/api/design/versions/{id}", new { name = "x", config = Journey })).StatusCode);
            Assert.Equal(status, (await client.PostAsync($"/api/design/versions/{id}/publish", null)).StatusCode);
            Assert.Equal(status, (await client.DeleteAsync($"/api/design/versions/{id}")).StatusCode);
            Assert.Equal(status, (await client.PostAsync("/api/design/reset", null)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync("/api/design/versions")).StatusCode);
    }

    [Fact]
    public async Task Saved_designs_are_complete_and_normalized()
    {
        var owner = await factory.CreateOwnerClientAsync();
        var saved = await Json(await owner.PostAsJsonAsync("/api/design/versions", new { name = "  Journey  ", config = Journey }));
        Assert.Equal("Journey", saved["name"]!.GetValue<string>());
        Assert.Equal("Draft", saved["status"]!.GetValue<string>());
        var config = saved["config"]!;
        Assert.Equal("#c2410c", config["light"]!["accent"]!.GetValue<string>());
        Assert.Equal("standard", config["topic"]!.GetValue<string>());   // missing keys take the default
        var sections = config["sections"]!.AsArray().Select(s => s!["id"]!.GetValue<string>()).ToList();
        Assert.Equal(["facts", "final", "steps", "features", "tracks", "audience"], sections);
        Assert.False(config["sections"]![1]!["visible"]!.GetValue<bool>());
    }

    [Theory]
    [InlineData("""{ "light": { "accent": "red;}body{display:none}" } }""")]
    [InlineData("""{ "dark": { "text": "</style><script>alert(1)</script>" } }""")]
    [InlineData("""{ "light": { "font-family": "#000000" } }""")]
    [InlineData("""{ "nav": "float" }""")]
    [InlineData("""{ "radius": 400 }""")]
    [InlineData("""{ "motion": "yes" }""")]
    [InlineData("""{ "sections": [ { "id": "facts" }, { "id": "facts" } ] }""")]
    [InlineData("""{ "sections": [ { "id": "<img src=x>" } ] }""")]
    [InlineData("""{ "css": "body{}" }""")]
    public async Task Anything_outside_the_allowed_values_is_refused(string config)
    {
        var owner = await factory.CreateOwnerClientAsync();
        var response = await owner.PostAsync("/api/design/versions",
            JsonContent.Create(new { name = "bad", config = JsonNode.Parse(config) }));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("invalid_design", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task One_version_is_live_and_earlier_ones_can_be_restored_or_reset()
    {
        var owner = await factory.CreateOwnerClientAsync();
        var first = (await Json(await owner.PostAsJsonAsync("/api/design/versions", new { name = "First", config = Journey })))["id"]!.GetValue<int>();
        var second = (await Json(await owner.PostAsJsonAsync("/api/design/versions", new { name = "Second", config = new { concept = "editorial" } })))["id"]!.GetValue<int>();

        await Json(await owner.PostAsync($"/api/design/versions/{first}/publish", null));
        var cache = factory.Services.GetRequiredService<PublishedDesignCache>();
        Assert.Equal("journey", (await cache.GetAsync())!["concept"]!.GetValue<string>());

        await Json(await owner.PostAsync($"/api/design/versions/{second}/publish", null));
        var all = (await Json(await owner.GetAsync("/api/design/versions"))).AsArray();
        Assert.Equal("Archived", all.Single(v => v!["id"]!.GetValue<int>() == first)!["status"]!.GetValue<string>());
        Assert.Equal("Published", all.Single(v => v!["id"]!.GetValue<int>() == second)!["status"]!.GetValue<string>());
        Assert.Equal("editorial", (await cache.GetAsync())!["concept"]!.GetValue<string>());

        // Live and archived versions are kept as they were; the live one can't be deleted.
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PutAsJsonAsync($"/api/design/versions/{first}", new { name = "x", config = Journey })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/design/versions/{second}")).StatusCode);

        // Restore the first one, then go back to the original design.
        await Json(await owner.PostAsync($"/api/design/versions/{first}/publish", null));
        Assert.Equal("journey", (await cache.GetAsync())!["concept"]!.GetValue<string>());
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PostAsync("/api/design/reset", null)).StatusCode);
        Assert.Null(await cache.GetAsync());
        Assert.DoesNotContain((await Json(await owner.GetAsync("/api/design/versions"))).AsArray(), v => v!["status"]!.GetValue<string>() == "Published");
    }

    [Fact]
    public void Index_html_carries_the_published_design_safely()
    {
        const string index = "<!doctype html>\n<html lang=\"en\" dir=\"ltr\">\n<head><title>DevPath</title></head><body></body></html>";
        Assert.Equal(index, SiteIndexHtml.Render(index, null, "design-concepts.css?v=1"));

        var (config, errors) = DesignConfigValidator.Validate("""{ "concept": "journey", "nav": "sidebar", "light": { "accent": "#c2410c" } }""");
        Assert.Empty(errors);
        var html = SiteIndexHtml.Render(index, config, "design-concepts.css?v=1");
        Assert.Contains("<html data-design=\"1\" data-concept=\"journey\" data-nav=\"sidebar\"", html);
        Assert.Contains("<style id=\"site-design\">:root[data-design]{font-size:100%;--radius:16px;--radius-sm:10px;--radius-xs:7px;}", html);
        Assert.Contains(":root[data-design]:not([data-theme='dark']){--accent:#c2410c;}", html);
        Assert.Contains("<link id=\"site-design-css\" rel=\"stylesheet\" href=\"design-concepts.css?v=1\">", html);
        Assert.Contains("<script type=\"application/json\" id=\"site-design-config\">{", html);
        Assert.True(html.IndexOf("site-design-config", StringComparison.Ordinal) < html.IndexOf("</head>", StringComparison.Ordinal));
        // The JSON can't end the script element early.
        var json = html[(html.IndexOf("site-design-config\">", StringComparison.Ordinal) + 20)..html.IndexOf("</script>", StringComparison.Ordinal)];
        Assert.DoesNotContain("<", json);

        // The current design writes nothing.
        Assert.True(DesignConfigValidator.IsCurrent(DesignConfigValidator.Validate("{}").Config!));
    }

    [Fact]
    public async Task Pages_carry_the_published_design_once_it_is_live()
    {
        // Tests run without the built frontend, so the fallback isn't mapped; the render step is covered above and the
        // live cache here. Publishing must clear the cache so the next page load has the new design.
        var owner = await factory.CreateOwnerClientAsync();
        var id = (await Json(await owner.PostAsJsonAsync("/api/design/versions", new { name = "Instrument", config = new { concept = "instrument", nav = "rail" } })))["id"]!.GetValue<int>();
        var cache = factory.Services.GetRequiredService<PublishedDesignCache>();
        await cache.GetAsync();
        await Json(await owner.PostAsync($"/api/design/versions/{id}/publish", null));
        Assert.Equal("rail", (await cache.GetAsync())!["nav"]!.GetValue<string>());
        await owner.PostAsync("/api/design/reset", null);
    }
}
