using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Products.Api.Tests;

/// <summary>Starts the sample in an environment, with a fresh product list each time.</summary>
public sealed class SampleApp(string environment) : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.UseSetting("Jwt:Key", "test-key-that-is-long-enough-0123456789");
    }

    public async Task<HttpClient> SignedInClientAsync()
    {
        var client = CreateClient();
        var token = await client.PostAsJsonAsync("/api/auth/token", new { userName = "sara" });
        token.EnsureSuccessStatusCode();
        var body = await token.Content.ReadFromJsonAsync<JsonObject>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", body!["accessToken"]!.GetValue<string>());
        return client;
    }
}

public class SameResponsesTests
{
    /// <summary>One step of the script: what was sent and what came back, with the parts that must match.</summary>
    private record Step(string Request, HttpStatusCode Status, string? Body, string? LocationEnd);

    /// <summary>Runs the same requests against one prefix, each on a fresh app, and records the answers.</summary>
    private static async Task<List<Step>> RunScriptAsync(string prefix)
    {
        await using var app = new SampleApp("Development");
        var anonymous = app.CreateClient();
        var client = await app.SignedInClientAsync();
        var steps = new List<Step>();

        async Task Record(string name, HttpResponseMessage response)
        {
            var text = await response.Content.ReadAsStringAsync();
            string? body = null;
            if (text.Length > 0)
            {
                var json = JsonNode.Parse(text)!;
                if (json is JsonObject o) { o.Remove("traceId"); o.Remove("instance"); }
                body = json.ToJsonString();
            }
            var location = response.Headers.Location?.ToString();
            steps.Add(new Step(name, response.StatusCode, body, location?[(location.LastIndexOf('/') + 1)..]));
        }

        var good = new { name = "USB-C hub", price = 899.5m, stock = 4 };
        await Record("list", await anonymous.GetAsync($"{prefix}"));
        await Record("search", await anonymous.GetAsync($"{prefix}?search=MOUSE"));
        await Record("get 1", await anonymous.GetAsync($"{prefix}/1"));
        await Record("get 99", await anonymous.GetAsync($"{prefix}/99"));
        await Record("get abc", await anonymous.GetAsync($"{prefix}/abc"));
        await Record("create without token", await anonymous.PostAsJsonAsync(prefix, good));
        await Record("create invalid", await client.PostAsJsonAsync(prefix, new { name = "x", price = 0, stock = -1 }));
        await Record("create", await client.PostAsJsonAsync(prefix, good));
        await Record("get 3", await anonymous.GetAsync($"{prefix}/3"));
        await Record("update", await client.PutAsJsonAsync($"{prefix}/3", new { name = "USB-C hub 7-in-1", price = 950m, stock = 3 }));
        await Record("update 99", await client.PutAsJsonAsync($"{prefix}/99", good));
        await Record("delete", await client.DeleteAsync($"{prefix}/3"));
        await Record("delete again", await client.DeleteAsync($"{prefix}/3"));
        await Record("list after", await anonymous.GetAsync($"{prefix}"));
        return steps;
    }

    [Fact]
    public async Task Minimal_endpoints_answer_exactly_like_the_controller()
    {
        var controller = await RunScriptAsync("/api/products");
        var minimal = await RunScriptAsync("/minimal/products");

        Assert.Equal(controller.Count, minimal.Count);
        for (var i = 0; i < controller.Count; i++)
            Assert.Equal(controller[i], minimal[i]);

        // And the script really exercised every outcome.
        Assert.Equal(
            [HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.NotFound, HttpStatusCode.NotFound,
             HttpStatusCode.Unauthorized, HttpStatusCode.BadRequest, HttpStatusCode.Created, HttpStatusCode.OK,
             HttpStatusCode.NoContent, HttpStatusCode.NotFound, HttpStatusCode.NoContent, HttpStatusCode.NotFound, HttpStatusCode.OK],
            controller.Select(s => s.Status));
        Assert.Equal("3", controller.Single(s => s.Request == "create").LocationEnd);
        var invalid = JsonNode.Parse(controller.Single(s => s.Request == "create invalid").Body!)!;
        Assert.Equal(3, invalid["errors"]!.AsObject().Count);
    }
}

public class SwaggerTests
{
    [Fact]
    public async Task Swagger_UI_and_document_load_in_Development()
    {
        await using var app = new SampleApp("Development");
        var client = app.CreateClient();

        var ui = await client.GetAsync("/swagger/index.html");
        Assert.Equal(HttpStatusCode.OK, ui.StatusCode);

        var doc = JsonNode.Parse(await client.GetStringAsync("/swagger/v1/swagger.json"))!;
        var paths = doc["paths"]!.AsObject().Select(p => p.Key).ToHashSet();
        Assert.Superset(paths, new HashSet<string> { "/api/products", "/api/products/{id}", "/minimal/products", "/minimal/products/{id}", "/api/auth/token" });

        // Every operation is documented: a summary and a tag.
        var operations = doc["paths"]!.AsObject().SelectMany(p => p.Value!.AsObject()).ToList();
        Assert.Equal(11, operations.Count);
        Assert.All(operations, o => Assert.False(string.IsNullOrWhiteSpace(o.Value!["summary"]?.GetValue<string>()), o.Key));
        var tags = operations.Select(o => o.Value!["tags"]![0]!.GetValue<string>()).ToHashSet();
        Assert.Equal(new HashSet<string> { "Products (controller)", "Products (minimal)", "Auth" }, tags);

        // The JWT scheme is defined and required, which is what makes the Authorize button work.
        var scheme = doc["components"]!["securitySchemes"]!["Bearer"]!;
        Assert.Equal("http", scheme["type"]!.GetValue<string>());
        Assert.Equal("bearer", scheme["scheme"]!.GetValue<string>());
        Assert.NotNull(doc["security"]);

        // Examples from the XML comments.
        var request = doc["components"]!["schemas"]!["SaveProductRequest"]!["properties"]!;
        Assert.Equal("Mechanical keyboard", request["name"]!["example"]!.GetValue<string>());
        var product = doc["components"]!["schemas"]!["ProductDto"]!["properties"]!;
        Assert.Equal(12, product["stock"]!["example"]!.GetValue<int>());
    }

    [Theory]
    [InlineData("/swagger/index.html")]
    [InlineData("/swagger/v1/swagger.json")]
    [InlineData("/api/auth/token")]
    public async Task Swagger_and_the_demo_token_are_404_in_Production(string url)
    {
        await using var app = new SampleApp("Production");
        var client = app.CreateClient();
        var response = url.EndsWith("token") ? await client.PostAsJsonAsync(url, new { userName = "sara" }) : await client.GetAsync(url);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);

        // The API itself still works.
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/minimal/products/1")).StatusCode);
    }
}
