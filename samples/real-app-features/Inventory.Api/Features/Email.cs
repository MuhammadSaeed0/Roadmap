using System.ComponentModel.DataAnnotations;
using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using Inventory.Api.Models;
using Microsoft.Extensions.Options;

namespace Inventory.Api.Features;

public sealed record EmailMessage(string To, string Subject, string HtmlBody);

public interface IEmailSender
{
    Task SendAsync(EmailMessage message, CancellationToken ct = default);
}

public sealed class EmailOptions
{
    /// <summary>"Log" writes emails to the log (development); "Api" posts them to an email provider.</summary>
    [Required] public string Provider { get; set; } = "Log";
    [Required, EmailAddress] public string From { get; set; } = "inventory@shop.example";
    [Required, EmailAddress] public string PurchasingTo { get; set; } = "purchasing@shop.example";
    public string ApiUrl { get; set; } = "";
    /// <summary>Never in a committed file: user-secrets locally, Email__ApiKey in production.</summary>
    public string ApiKey { get; set; } = "";
}

/// <summary>Development: nothing leaves the machine.</summary>
public sealed class LogEmailSender(ILogger<LogEmailSender> log) : IEmailSender
{
    public Task SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        log.LogInformation("Email to {To}: {Subject}", message.To, message.Subject);
        return Task.CompletedTask;
    }
}

/// <summary>Production: a provider's HTTP API (Brevo, SendGrid, Mailgun all look like this).</summary>
public sealed class ApiEmailSender(HttpClient http, IOptions<EmailOptions> options) : IEmailSender
{
    public async Task SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        var o = options.Value;
        using var request = new HttpRequestMessage(HttpMethod.Post, o.ApiUrl)
        {
            Content = JsonContent.Create(new { from = o.From, to = message.To, subject = message.Subject, html = message.HtmlBody }),
        };
        request.Headers.Add("api-key", o.ApiKey);
        using var response = await http.SendAsync(request, ct);
        response.EnsureSuccessStatusCode(); // a failure throws, and the outbox retries later
    }
}

public static class EmailTemplates
{
    public const string LowStock = "<p>Low stock: <b>{{name}}</b> ({{stock}} left, reorder level {{level}}).</p>";

    /// <summary>Every value is HTML-encoded, so a product name can never change the email.</summary>
    public static string Render(string template, IReadOnlyDictionary<string, string> values) =>
        Regex.Replace(template, @"\{\{(\w+)\}\}", m =>
            values.TryGetValue(m.Groups[1].Value, out var v)
                ? WebUtility.HtmlEncode(v)
                : throw new KeyNotFoundException($"missing template value {m.Groups[1].Value}"));
}

/// <summary>Sends pending outbox messages: one attempt each, then 1, 2 and 4 minutes later, then gives up.</summary>
public sealed class OutboxDispatcher(InventoryStore store, IEmailSender sender, TimeProvider clock, ILogger<OutboxDispatcher> log)
{
    public const int MaxAttempts = 4;

    public async Task<int> DispatchOnceAsync(CancellationToken ct = default)
    {
        var now = clock.GetUtcNow();
        var due = store.Outbox.Where(m => m.Status == OutboxStatus.Pending && m.NextAttemptAt <= now).ToList();
        var sent = 0;
        foreach (var message in due)
        {
            ct.ThrowIfCancellationRequested();
            message.Attempts++;
            try
            {
                await sender.SendAsync(new EmailMessage(message.To, message.Subject, message.HtmlBody), ct);
                message.Status = OutboxStatus.Sent;
                sent++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                message.LastError = ex.Message;
                if (message.Attempts >= MaxAttempts)
                {
                    message.Status = OutboxStatus.Failed;
                    log.LogError(ex, "Email {Id} failed {Attempts} times; giving up", message.Id, message.Attempts);
                }
                else
                {
                    message.NextAttemptAt = now.AddMinutes(Math.Pow(2, message.Attempts - 1));
                    log.LogWarning(ex, "Email {Id} failed; retrying at {Next}", message.Id, message.NextAttemptAt);
                }
            }
        }
        return sent;
    }
}

/// <summary>The background loop. The request only writes the outbox row; this sends it.</summary>
public sealed class OutboxSender(IServiceScopeFactory scopes, IConfiguration config, ILogger<OutboxSender> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(config.GetValue("Outbox:IntervalSeconds", 5)));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<OutboxDispatcher>().DispatchOnceAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "Outbox dispatch failed; trying again on the next tick");
            }
        }
    }
}
