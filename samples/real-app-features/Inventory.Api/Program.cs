using Inventory.Api.Features;
using Inventory.Api.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

// Uploads: a folder outside wwwroot, and a server-wide body limit (endpoints can only lower it).
builder.Services.AddOptions<StorageOptions>()
    .Bind(builder.Configuration.GetSection("Storage"))
    .PostConfigure<IWebHostEnvironment>((o, env) =>
        o.Root = Path.GetFullPath(string.IsNullOrWhiteSpace(o.Root) ? Path.Combine(env.ContentRootPath, "storage") : o.Root));
builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = 10 * 1024 * 1024);

builder.Services.AddAuthentication(DemoAuthHandler.SchemeName)
    .AddScheme<AuthenticationSchemeOptions, DemoAuthHandler>(DemoAuthHandler.SchemeName, null);
builder.Services.AddAuthorization();

builder.Services.AddSingleton<InventoryStore>();
builder.Services.AddSingleton(TimeProvider.System);

// Caching: HybridCache, with Redis behind it when a connection string is configured.
var redis = builder.Configuration.GetConnectionString("Redis");
if (!string.IsNullOrWhiteSpace(redis))
    builder.Services.AddStackExchangeRedisCache(o => o.Configuration = redis);
builder.Services.AddHybridCache(o => o.MaximumPayloadBytes = 1024 * 1024);
builder.Services.AddOutputCache();
builder.Services.AddSingleton<ReportService>();

// Email: settings from configuration; with Provider=Api the key must exist or the app does not start.
builder.Services.AddOptions<EmailOptions>()
    .Bind(builder.Configuration.GetSection("Email"))
    .ValidateDataAnnotations()
    .Validate(o => o.Provider != "Api" || (!string.IsNullOrWhiteSpace(o.ApiKey) && Uri.IsWellFormedUriString(o.ApiUrl, UriKind.Absolute)),
        "Email:ApiKey and Email:ApiUrl are required when Email:Provider is Api. Use user-secrets locally or Email__ApiKey in production.")
    .ValidateOnStart();
if (builder.Configuration["Email:Provider"] == "Api")
    builder.Services.AddHttpClient<IEmailSender, ApiEmailSender>();
else
    builder.Services.AddSingleton<IEmailSender, LogEmailSender>();
builder.Services.AddScoped<OutboxDispatcher>();
builder.Services.AddScoped<OrphanFileCleaner>();

// Background work: the email sender and the nightly cleanup.
if (builder.Configuration.GetValue("BackgroundJobs:Enabled", true))
{
    builder.Services.AddHostedService<OutboxSender>();
    builder.Services.AddHostedService<NightlyCleanup>();
}
builder.Services.Configure<HostOptions>(o => o.ShutdownTimeout = TimeSpan.FromSeconds(30));

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();
app.UseOutputCache();

app.MapGet("/", () => Results.Redirect("/api/products"));
app.MapStock();
app.MapUploads();

app.Run();

public partial class Program;
