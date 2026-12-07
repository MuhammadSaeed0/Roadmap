using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace DevPath.Api.Tests;

/// <summary>A clock the test moves by hand, to expire demo tokens without waiting.</summary>
public sealed class ManualClock : TimeProvider
{
    public DateTimeOffset Now { get; set; } = DateTimeOffset.UtcNow;
    public override DateTimeOffset GetUtcNow() => Now;
}

/// <summary>The login demo of the Angular lessons (/api/demo/*): token, protected call, expiry, refresh, logout.</summary>
public class DemoAuthTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private (HttpClient Client, ManualClock Clock) Demo()
    {
        var clock = new ManualClock();
        var host = factory.WithWebHostBuilder(b => b.ConfigureServices(s =>
        {
            s.RemoveAll<TimeProvider>();
            s.AddSingleton<TimeProvider>(clock);
        }));
        // Handles cookies like a browser: the refresh cookie is sent back to /api/demo/auth only.
        return (host.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true }), clock);
    }

    private static async Task<JsonNode> Json(HttpResponseMessage r) => JsonNode.Parse(await r.Content.ReadAsStringAsync())!;

    private static async Task<string> SignInAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/demo/auth/token", new { email = DemoAuth.Email, password = DemoAuth.Password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await Json(response);
        Assert.Equal(30, body["expiresIn"]!.GetValue<int>());
        Assert.Equal(DemoAuth.Email, body["user"]!["email"]!.GetValue<string>());
        // The refresh token is only in an HttpOnly, Strict cookie for /api/demo/auth, never in the body.
        Assert.Null(body["refreshToken"]);
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"), c => c.StartsWith(DemoAuth.RefreshCookie + "="));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/api/demo/auth", cookie, StringComparison.OrdinalIgnoreCase);
        return body["accessToken"]!.GetValue<string>();
    }

    private static Task<HttpResponseMessage> ProjectsAsync(HttpClient client, string? token)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/demo/projects");
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client.SendAsync(request);
    }

    [Fact]
    public async Task Wrong_credentials_get_401_and_no_cookie()
    {
        var (client, _) = Demo();
        var response = await client.PostAsJsonAsync("/api/demo/auth/token", new { email = DemoAuth.Email, password = "nope" });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("invalid_credentials", (await Json(response))["code"]!.GetValue<string>());
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task The_protected_endpoint_needs_a_valid_unexpired_token()
    {
        var (client, clock) = Demo();
        Assert.Equal(HttpStatusCode.Unauthorized, (await ProjectsAsync(client, null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await ProjectsAsync(client, "not-a-token")).StatusCode);

        var token = await SignInAsync(client);
        var ok = await ProjectsAsync(client, token);
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        Assert.Equal(3, (await Json(ok)).AsArray().Count);

        // No clock skew: one second after the 30 seconds, the token is refused.
        clock.Now += TimeSpan.FromSeconds(31);
        Assert.Equal(HttpStatusCode.Unauthorized, (await ProjectsAsync(client, token)).StatusCode);
    }

    [Fact]
    public async Task Refresh_issues_a_new_access_token_once_per_refresh_cookie()
    {
        var (client, clock) = Demo();
        await SignInAsync(client);
        clock.Now += TimeSpan.FromSeconds(31);

        var refreshed = await client.PostAsync("/api/demo/auth/refresh", null);
        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);
        var token = (await Json(refreshed))["accessToken"]!.GetValue<string>();
        Assert.Equal(HttpStatusCode.OK, (await ProjectsAsync(client, token)).StatusCode);   // the retried request succeeds

        // Rotation: each refresh cookie works once. Replaying a used one (a stolen copy) fails.
        var manual = factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });
        var signIn = await manual.PostAsJsonAsync("/api/demo/auth/token", new { email = DemoAuth.Email, password = DemoAuth.Password });
        var cookie = signIn.Headers.GetValues("Set-Cookie").Single(c => c.StartsWith(DemoAuth.RefreshCookie + "=")).Split(';')[0];
        HttpRequestMessage Refresh() { var r = new HttpRequestMessage(HttpMethod.Post, "/api/demo/auth/refresh"); r.Headers.Add("Cookie", cookie); return r; }
        Assert.Equal(HttpStatusCode.OK, (await manual.SendAsync(Refresh())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await manual.SendAsync(Refresh())).StatusCode);
    }

    [Fact]
    public async Task Refresh_without_a_cookie_or_after_logout_fails_and_clears_the_cookie()
    {
        var (client, _) = Demo();
        var none = await client.PostAsync("/api/demo/auth/refresh", null);
        Assert.Equal(HttpStatusCode.Unauthorized, none.StatusCode);
        Assert.Equal("refresh_failed", (await Json(none))["code"]!.GetValue<string>());

        await SignInAsync(client);
        var logout = await client.PostAsync("/api/demo/auth/logout", null);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        Assert.Contains(logout.Headers.GetValues("Set-Cookie"), c => c.StartsWith(DemoAuth.RefreshCookie + "=;"));
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/demo/auth/refresh", null)).StatusCode);
    }

    [Fact]
    public async Task The_refresh_token_expires_after_its_lifetime()
    {
        var (client, clock) = Demo();
        await SignInAsync(client);
        clock.Now += DemoAuth.RefreshTokenLifetime + TimeSpan.FromSeconds(1);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/demo/auth/refresh", null)).StatusCode);
    }

    [Fact]
    public async Task A_demo_token_opens_nothing_of_the_site()
    {
        var (client, _) = Demo();
        var token = await SignInAsync(client);
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/roadmap");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.SendAsync(request)).StatusCode);
    }
}
