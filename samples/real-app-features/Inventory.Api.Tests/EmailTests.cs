using System.Net;
using System.Net.Http.Json;
using Inventory.Api.Features;
using Inventory.Api.Models;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Inventory.Api.Tests;

public class EmailTests
{
    private static Task<int> Dispatch(TestApp app) =>
        app.InScope(sp => sp.GetRequiredService<OutboxDispatcher>().DispatchOnceAsync());

    private static IReadOnlyList<OutboxMessage> Outbox(TestApp app) => app.Services.GetRequiredService<InventoryStore>().Outbox;

    [Fact]
    public async Task Dropping_below_the_reorder_level_writes_an_outbox_row_and_sends_nothing_in_the_request()
    {
        using var app = new TestApp();
        var response = await app.SignedIn().PutAsJsonAsync("/api/products/1/stock", new StockUpdate(4)); // Keyboard: level 5

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var message = Assert.Single(Outbox(app));
        Assert.Equal(OutboxStatus.Pending, message.Status);
        Assert.Equal("Low stock: Keyboard", message.Subject);
        Assert.Empty(app.Email.Sent); // the request only wrote the row

        Assert.Equal(1, await Dispatch(app));
        Assert.Equal(OutboxStatus.Sent, Assert.Single(Outbox(app)).Status);
        Assert.Single(app.Email.Sent);
    }

    [Fact]
    public async Task Staying_low_does_not_send_the_same_alert_again()
    {
        using var app = new TestApp();
        var client = app.SignedIn();
        await client.PutAsJsonAsync("/api/products/1/stock", new StockUpdate(4));
        await client.PutAsJsonAsync("/api/products/1/stock", new StockUpdate(3));
        Assert.Single(Outbox(app));
    }

    [Fact]
    public async Task A_failing_provider_is_retried_after_1_2_and_4_minutes_then_marked_failed()
    {
        using var app = new TestApp();
        app.Email.Fail = true;
        await app.SignedIn().PutAsJsonAsync("/api/products/1/stock", new StockUpdate(0));

        foreach (var wait in new[] { 1, 2, 4 })
        {
            await Dispatch(app);
            var message = Assert.Single(Outbox(app));
            Assert.Equal(OutboxStatus.Pending, message.Status);
            Assert.Equal(app.Clock.Now.AddMinutes(wait), message.NextAttemptAt);

            Assert.Equal(0, await Dispatch(app)); // not due yet: no attempt
            app.Clock.Advance(TimeSpan.FromMinutes(wait));
        }

        await Dispatch(app);
        var failed = Assert.Single(Outbox(app));
        Assert.Equal(OutboxStatus.Failed, failed.Status);
        Assert.Equal(OutboxDispatcher.MaxAttempts, failed.Attempts);
        Assert.Equal("provider is down", failed.LastError);
    }

    [Fact]
    public void Template_values_are_html_encoded()
    {
        var html = EmailTemplates.Render(EmailTemplates.LowStock, new Dictionary<string, string>
        {
            ["name"] = "<script>alert(1)</script>", ["stock"] = "1", ["level"] = "5",
        });
        Assert.DoesNotContain("<script>", html);
        Assert.Contains("&lt;script&gt;", html);
    }

    [Fact]
    public void The_api_provider_without_a_key_stops_the_app_at_startup()
    {
        var error = StartupError(new() { ["Email:Provider"] = "Api", ["Email:ApiUrl"] = "https://api.mail.example/send" });
        Assert.Contains("Email:ApiKey", error.Message);
    }

    // When the app fails to start, WebApplicationFactory sometimes reports ObjectDisposedException instead of the real
    // error (its deferred host races with the failed startup). Try a fresh app again in that case, so the test checks
    // the validation and not the race.
    private static OptionsValidationException StartupError(Dictionary<string, string?> settings)
    {
        for (var attempt = 1; ; attempt++)
        {
            using var app = new TestApp(settings);
            try
            {
                app.SignedIn();
            }
            catch (OptionsValidationException error)
            {
                return error;
            }
            catch (ObjectDisposedException) when (attempt < 5)
            {
                continue;
            }
            throw new Xunit.Sdk.XunitException("The app started although Email:ApiKey is missing.");
        }
    }

    [Fact]
    public void The_api_provider_with_a_key_from_configuration_starts()
    {
        // In real life the key comes from user-secrets or the Email__ApiKey environment variable, never a file.
        using var app = new TestApp(new()
        {
            ["Email:Provider"] = "Api", ["Email:ApiUrl"] = "https://api.mail.example/send", ["Email:ApiKey"] = "test-key",
        });
        app.SignedIn();
        Assert.IsType<ApiEmailSender>(app.Services.GetRequiredService<IEmailSender>());
    }
}
