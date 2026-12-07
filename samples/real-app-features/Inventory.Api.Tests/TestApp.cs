using Inventory.Api.Features;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace Inventory.Api.Tests;

/// <summary>A test clock: the tests move time forward instead of waiting.</summary>
public sealed class ManualClock : TimeProvider
{
    public DateTimeOffset Now { get; set; } = new(2026, 1, 1, 9, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => Now;
    public void Advance(TimeSpan by) => Now += by;
}

/// <summary>Records every email instead of sending it; can be told to fail.</summary>
public sealed class FakeEmailSender : IEmailSender
{
    public List<EmailMessage> Sent { get; } = [];
    public bool Fail { get; set; }

    public Task SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        if (Fail) throw new HttpRequestException("provider is down");
        Sent.Add(message);
        return Task.CompletedTask;
    }
}

/// <summary>One app per test: its own store, its own storage folder, no background loops, a fake sender and clock.</summary>
public sealed class TestApp : WebApplicationFactory<Program>
{
    public string StorageRoot { get; } = Path.Combine(Path.GetTempPath(), "inventory-tests", Guid.NewGuid().ToString("N"));
    public ManualClock Clock { get; } = new();
    public FakeEmailSender Email { get; } = new();
    private readonly Dictionary<string, string?> _settings;

    public TestApp(Dictionary<string, string?>? settings = null) => _settings = settings ?? [];

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("Storage:Root", StorageRoot);
        builder.UseSetting("BackgroundJobs:Enabled", "false"); // the tests call the jobs directly
        foreach (var (key, value) in _settings) builder.UseSetting(key, value);
        builder.ConfigureTestServices(services =>
        {
            services.AddSingleton<TimeProvider>(Clock);
            if (!_settings.ContainsKey("Email:Provider")) services.AddSingleton<IEmailSender>(Email);
        });
    }

    public HttpClient SignedIn()
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Add("X-Demo-User", "sara");
        return client;
    }

    public async Task<T> InScope<T>(Func<IServiceProvider, Task<T>> run)
    {
        await using var scope = Services.CreateAsyncScope();
        return await run(scope.ServiceProvider);
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (Directory.Exists(StorageRoot)) Directory.Delete(StorageRoot, recursive: true);
    }
}
