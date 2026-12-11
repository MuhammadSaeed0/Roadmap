using System.Security.Claims;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using DevPath.Api.Controllers;
using DevPath.Api.Data;
using DevPath.Api.Data.Seeding;
using DevPath.Api.Middleware;
using DevPath.Api.Models;
using DevPath.Api.Services;
using DevPath.Api.Services.Cv;
using DevPath.Api.Validation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(o => o.AddServerHeader = false);   // don't advertise the server software

// `dotnet DevPath.Api.dll --check-config` (used by deploy/publish.ps1) lists missing production settings and exits.
if (args.Contains("--check-config"))
{
    var missing = ProductionSettings.Problems(builder.Configuration);
    Console.WriteLine(missing.Count == 0 ? "Production configuration looks complete." : "Production configuration is incomplete:");
    foreach (var problem in missing) Console.WriteLine("- " + problem);
    Environment.Exit(missing.Count == 0 ? 0 : 1);
}

// A live deployment refuses to start with development settings (LocalDB, console-only email, localhost links).
if (builder.Environment.IsProduction() && ProductionSettings.Problems(builder.Configuration) is { Count: > 0 } problems)
    throw new InvalidOperationException("Production configuration is incomplete:" + Environment.NewLine + "- " +
        string.Join(Environment.NewLine + "- ", problems) + Environment.NewLine + "See docs/DEPLOYMENT.md.");

// ---------- Database ----------
// The connection string lives in appsettings.json (LocalDB, Windows authentication, no password).
// To use a different server or credentials, override it with user secrets — see README.
var connectionString = builder.Configuration.GetConnectionString("DevPath")
    ?? throw new InvalidOperationException("Connection string 'DevPath' is missing from configuration.");

// Counts database round trips per request (reported by RequestTimingMiddleware).
builder.Services.AddSingleton<QueryCountingInterceptor>();
builder.Services.AddDbContext<AppDbContext>((services, options) =>
{
    options.UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure(3));
    options.AddInterceptors(services.GetRequiredService<QueryCountingInterceptor>());
    if (builder.Environment.IsDevelopment())
        options.EnableDetailedErrors();
});

// ---------- Accounts ----------
// ASP.NET Core Identity stores accounts in the same database (AspNetUsers…) with salted
// PBKDF2 password hashes. Signing in issues an HttpOnly cookie; the API answers 401/403 as
// ProblemDetails instead of redirecting, because the client is the Angular app.
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, HttpCurrentUser>();
builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies();
// The login demo of the Angular lessons (/demo/login-flow): its own JWT scheme for /api/demo/* only, never the
// default, so the site's cookie sign-in is unaffected. ClockSkew is zero so a 30-second token really expires after
// 30 seconds, and lifetimes are checked against the app's TimeProvider (tests move it forward).
builder.Services.AddSingleton<DemoAuthKeys>();
builder.Services.AddSingleton<DemoTokenService>();
builder.Services.AddAuthentication().AddJwtBearer(DemoAuth.Scheme);
builder.Services.AddOptions<Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerOptions>(DemoAuth.Scheme)
    .Configure<DemoAuthKeys, TimeProvider>((o, keys, clock) =>
    {
        o.MapInboundClaims = false;
        o.TokenValidationParameters = new Microsoft.IdentityModel.Tokens.TokenValidationParameters
        {
            ValidIssuer = DemoAuth.Issuer,
            ValidAudience = DemoAuth.Audience,
            IssuerSigningKey = keys.SigningKey,
            ClockSkew = TimeSpan.Zero,
            LifetimeValidator = (notBefore, expires, _, _) =>
            {
                var now = clock.GetUtcNow().UtcDateTime;
                return (notBefore is null || notBefore <= now) && expires is not null && expires > now;
            },
        };
    });
builder.Services.AddIdentityCore<AppUser>(o =>
    {
        o.User.RequireUniqueEmail = true;
        o.Password.RequiredLength = 8;
        o.Password.RequireDigit = true;
        o.Password.RequireLowercase = false;
        o.Password.RequireUppercase = false;
        o.Password.RequireNonAlphanumeric = false;
        o.Lockout.MaxFailedAccessAttempts = 5;
        o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
        o.Lockout.AllowedForNewUsers = true;
    })
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<AppDbContext>()
    .AddSignInManager()
    .AddDefaultTokenProviders()
    .AddPasswordValidator<LetterPasswordValidator>();
builder.Services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromHours(1));
// After a password change or reset, other devices are signed out within this interval.
builder.Services.Configure<SecurityStampValidatorOptions>(o => o.ValidationInterval = TimeSpan.FromMinutes(5));
builder.Services.ConfigureApplicationCookie(o =>
{
    o.Cookie.Name = "devpath.auth";
    o.Cookie.HttpOnly = true;
    // localhost:4200 and localhost:5080 are the same site, so Strict still works and blocks cross-site requests (CSRF).
    o.Cookie.SameSite = SameSiteMode.Strict;
    // The live site is HTTPS only, so the cookie is never sent over plain HTTP there.
    o.Cookie.SecurePolicy = builder.Environment.IsProduction() ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
    o.ExpireTimeSpan = TimeSpan.FromDays(14);
    o.SlidingExpiration = true;
    o.Events.OnRedirectToLogin = ctx => WriteAuthProblem(ctx, StatusCodes.Status401Unauthorized, "unauthenticated", "Sign in to continue.");
    o.Events.OnRedirectToAccessDenied = ctx => WriteAuthProblem(ctx, StatusCodes.Status403Forbidden, "forbidden", "You are not allowed to do that.");
});
// Every endpoint needs a signed-in, verified and approved account unless it says otherwise.
// The account's status and roles are read from the database on each request, so approving,
// suspending or demoting someone takes effect immediately.
builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser()
        .AddRequirements(new ActiveSessionRequirement(), new ApprovedAccountRequirement()).Build())
    .AddPolicy(Policies.SignedIn, p => p.RequireAuthenticatedUser().AddRequirements(new ActiveSessionRequirement()))
    .AddPolicy(Policies.Admin, p => p.RequireAuthenticatedUser().AddRequirements(new ActiveSessionRequirement(), new AdminRequirement()))
    .AddPolicy(Policies.Owner, p => p.RequireAuthenticatedUser().AddRequirements(new ActiveSessionRequirement(), new OwnerRequirement()))
    // The login demo: a valid demo token, and nothing about site accounts.
    .AddPolicy(DemoAuth.Policy, p => p.AddAuthenticationSchemes(DemoAuth.Scheme).RequireAuthenticatedUser());
builder.Services.AddScoped<IAuthorizationHandler, AccountRequirementsHandler>();
builder.Services.AddSingleton<IAuthorizationMiddlewareResultHandler, ProblemAuthorizationResultHandler>();
builder.Services.AddScoped<AccountAccess>();
builder.Services.AddScoped<AccountTokenService>();
builder.Services.AddScoped<AccountEmails>();
builder.Services.AddScoped<AccountWorkflow>();
builder.Services.AddScoped<AdminService>();
builder.Services.AddScoped<SiteDesignService>();
builder.Services.AddScoped<WeeklyDigestSender>();
builder.Services.AddScoped<ProjectLinksService>();
builder.Services.AddHttpClient<ILiveSiteProber, LiveSiteProber>(client =>
    {
        client.Timeout = LiveSiteProber.Timeout + TimeSpan.FromSeconds(2);
        client.DefaultRequestHeaders.UserAgent.ParseAdd("DevPath-LiveCheck/1.0");
    })
    .ConfigurePrimaryHttpMessageHandler(LiveSiteProber.CreateHandler);
// The weekly email runs hourly while the site is up; tests drive WeeklyDigestSender directly instead.
if (!builder.Environment.IsEnvironment("Testing") && builder.Configuration.GetValue("Digest:Enabled", true))
    builder.Services.AddHostedService<WeeklyDigestService>();
// Re-checks the live links listed on /showcase; tests call ProjectLinksService.RecheckShowcaseAsync directly.
if (!builder.Environment.IsEnvironment("Testing"))
    builder.Services.AddHostedService<LiveCheckService>();
builder.Services.AddSingleton<PublishedDesignCache>();

// Keys that protect the auth cookie live in the database, so sign-ins survive app restarts and
// redeploys on hosts where the app can't keep files between deployments.
builder.Services.AddDataProtection().PersistKeysToDbContext<AppDbContext>().SetApplicationName("DevPath");

// Email: "Log" writes messages to the console (development); "Brevo" delivers them. The API key is a secret
// (environment variable Email__Brevo__ApiKey) — see docs/EMAIL.md.
builder.Services.Configure<EmailOptions>(builder.Configuration.GetSection(EmailOptions.SectionName));
if (string.Equals(builder.Configuration["Email:Provider"], "Brevo", StringComparison.OrdinalIgnoreCase))
    builder.Services.AddHttpClient<IAccountEmailSender, BrevoEmailSender>(client => client.Timeout = TimeSpan.FromSeconds(15));
else
    builder.Services.AddScoped<IAccountEmailSender, LoggingAccountEmailSender>();

// Slows down password guessing and sign-up spam: N attempts per minute per client address.
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.OnRejected = async (ctx, ct) =>
    {
        var problem = new ProblemDetails { Status = 429, Title = "Too many attempts. Wait a minute and try again." };
        problem.Extensions["code"] = "rate_limited";
        await ctx.HttpContext.Response.WriteAsJsonAsync(problem, (System.Text.Json.JsonSerializerOptions?)null, "application/problem+json", ct);
    };
    o.AddPolicy(AuthRateLimit.Policy, http => RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = builder.Configuration.GetValue("Auth:AttemptsPerMinute", 10),
            Window = TimeSpan.FromMinutes(1),
        }));
    o.AddPolicy(DevPath.Api.Controllers.UsageController.VisitPolicy, http => RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
    // Per account: rendering a CV costs CPU.
    static string Account(HttpContext http) =>
        http.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? http.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    o.AddPolicy(CvRateLimits.Render, http => RateLimitPartition.GetFixedWindowLimiter(Account(http),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 90, Window = TimeSpan.FromMinutes(1) }));
    // Per account: a few interview experiences a day (the account is counted here, never stored with the experience).
    o.AddPolicy(DevPath.Api.Controllers.InterviewExperiencesController.SubmitPolicy, http => RateLimitPartition.GetFixedWindowLimiter(Account(http),
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = builder.Configuration.GetValue("InterviewExperiences:SubmissionsPerDay", 3),
            Window = TimeSpan.FromDays(1),
        }));
});

// ---------- API ----------
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()))
    .AddConsistentValidationResponses();

// The host sends about 20 KB/s, so bytes decide how fast a page opens. JSON shrinks 4-10 times (the roadmap answer:
// 148 KB → 39 KB). Static bundles keep their build-time Brotli copies (PrecompressedStaticFiles); this covers
// the API answers and the HTML of the app routes. No answer mixes a secret with text the visitor typed, so
// compressing over HTTPS is safe here (the sign-in cookie travels in headers, which this doesn't touch).
builder.Services.AddResponseCompression(o =>
{
    o.EnableForHttps = true;
    o.Providers.Add<BrotliCompressionProvider>();
    o.Providers.Add<GzipCompressionProvider>();
    o.MimeTypes = ResponseCompressionDefaults.MimeTypes.Concat(["application/problem+json"]);
});
// Brotli "optimal" (quality 4): the roadmap answer 148 KB → 39 KB in about 8 ms; "fastest" only reached 68 KB.
// Gzip (for the rare browser without Brotli) stays fast.
builder.Services.Configure<BrotliCompressionProviderOptions>(o => o.Level = System.IO.Compression.CompressionLevel.Optimal);
builder.Services.Configure<GzipCompressionProviderOptions>(o => o.Level = System.IO.Compression.CompressionLevel.Fastest);

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddOpenApi();

// The Angular dev server runs on another port, so the browser needs CORS permission. In production the
// API serves the app itself (same origin), so CORS isn't enabled there at all.
const string FrontendCors = "frontend";
builder.Services.AddCors(options => options.AddPolicy(FrontendCors, policy =>
    policy.WithOrigins(builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? ["http://localhost:4200"])
          .AllowAnyHeader()
          .AllowAnyMethod()
          .AllowCredentials()));   // the auth cookie travels with cross-origin requests from the Angular dev server

builder.Services.AddHttpClient(ResourceService.HttpClientName, client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("DevPath-LinkChecker/1.0 (+local learning app)");
});

// YouTube: the API key comes from user secrets or an environment variable (YouTube__ApiKey), never the frontend.
builder.Services.Configure<YouTubeOptions>(builder.Configuration.GetSection(YouTubeOptions.SectionName));
builder.Services.AddHttpClient<IYouTubeClient, YouTubeClient>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(10);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("DevPath/1.0 (+local learning app)");
});

// ---------- Application services ----------
builder.Services.Configure<ProgressOptions>(builder.Configuration.GetSection(ProgressOptions.SectionName));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<DbSeeder>();
builder.Services.AddSingleton<ContentCache>();
builder.Services.AddScoped<LearningStateLoader>();
builder.Services.AddScoped<TrackContext>();
builder.Services.AddScoped<TrackService>();
builder.Services.AddScoped<MarketGapService>();
builder.Services.AddScoped<InterviewExperienceService>();
builder.Services.AddScoped<InterviewEnglishService>();
builder.Services.AddScoped<TopicService>();
builder.Services.AddScoped<PhaseTimeService>();
builder.Services.AddScoped<DeepLayerService>();
builder.Services.AddSingleton<GlossaryService>();
builder.Services.AddScoped<ProjectService>();
builder.Services.AddScoped<StudySessionService>();
builder.Services.AddScoped<UsageService>();
builder.Services.AddScoped<ResourceService>();
builder.Services.AddScoped<PracticeService>();
builder.Services.AddScoped<ChallengeService>();
builder.Services.AddScoped<GuidedProjectService>();
builder.Services.AddScoped<InterviewService>();
builder.Services.AddScoped<SiteStatsService>();
builder.Services.AddScoped<NoteService>();
builder.Services.AddScoped<ReviewService>();
builder.Services.AddScoped<PreferenceService>();
builder.Services.AddScoped<RecommendationService>();
builder.Services.AddScoped<StudyPlanService>();
builder.Services.AddScoped<DashboardService>();
builder.Services.AddScoped<AnalyticsService>();
builder.Services.AddScoped<CareerReadinessService>();
// Developer level rules are read once at start-up; a broken rules file stops the app instead of giving wrong levels.
builder.Services.AddSingleton(_ => DevPath.Api.Services.Skills.SkillRules.Load());
builder.Services.AddScoped<DevPath.Api.Services.Skills.SkillAssessmentService>();
builder.Services.AddScoped<SearchService>();
builder.Services.AddScoped<ProfileService>();
builder.Services.AddScoped<CertificateService>();
builder.Services.AddScoped<PeerReviewService>();
builder.Services.AddScoped<TopicVideoService>();
builder.Services.AddScoped<QuizService>();
builder.Services.AddScoped<PlacementService>();
builder.Services.AddScoped<PlaygroundService>();
// CV builder. The fonts embedded in exported CVs ship with the app (Resources/Fonts).
CvPdfRenderer.EnsureConfigured(Path.Combine(AppContext.BaseDirectory, "Resources", "Fonts"));
builder.Services.AddSingleton<CvPdfRenderer>();
builder.Services.AddSingleton<CvDocxRenderer>();
builder.Services.AddScoped<CvService>();
builder.Services.AddScoped<CvSuggestionService>();
builder.Services.AddScoped<CvAnalysisService>();

var app = builder.Build();

// ---------- HTTP pipeline (order matters) ----------
app.UseMiddleware<RequestTimingMiddleware>();   // outermost, so it logs the final status code
app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
    app.MapOpenApi().AllowAnonymous(); // http://localhost:5080/openapi/v1.json
else
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseMiddleware<SecurityHeadersMiddleware>();
// In production the built Angular app is served from wwwroot by this same site (see docs/DEPLOYMENT.md).
var hasFrontend = app.Environment.WebRootFileProvider.GetFileInfo("index.html").Exists;
if (hasFrontend)
{
    // The in-browser C# runner compiles learner code against reference assemblies (.dll), served as plain data.
    var contentTypes = new FileExtensionContentTypeProvider();
    contentTypes.Mappings[".dll"] = "application/octet-stream";
    // The Python runner (Pyodide) loads its WebAssembly glue as an ES module: browsers refuse modules without a JS type.
    contentTypes.Mappings[".mjs"] = "text/javascript";
    contentTypes.Mappings[".wasm"] = "application/wasm";
    app.UseMiddleware<PrecompressedStaticFiles>(contentTypes);
    app.UseStaticFiles(new StaticFileOptions { ContentTypeProvider = contentTypes, OnPrepareResponse = NoCacheForHtml });
}

// index.html names the current hashed bundles. Without this header browsers may reuse an old copy after a deploy,
// and keep showing the previous release until a hard refresh.
// The bundles (main-XXXXXXXX.js, chunk-XXXXXXXX.js, styles-XXXXXXXX.css …) carry a content hash in their name, so a
// browser may keep them for a year without asking again; without a header it re-validated each one with the slow host.
static void NoCacheForHtml(StaticFileResponseContext ctx)
{
    // The fallback serves index.html for every app route, so the file name decides, not the request path.
    var path = ctx.File.Name.EndsWith(".html", StringComparison.OrdinalIgnoreCase) ? ctx.File.Name : ctx.Context.Request.Path.Value ?? ctx.File.Name;
    var cacheControl = StaticCaching.For(path);
    if (cacheControl is not null) ctx.Context.Response.Headers.CacheControl = cacheControl;
}

// After the static files (they bring their own Brotli copies), before everything that writes JSON or the app's HTML.
app.UseResponseCompression();
if (app.Environment.IsDevelopment()) app.UseCors(FrontendCors);
app.UseMiddleware<OriginCheckMiddleware>();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapControllers();

// Lightweight health check the Angular app uses to show an "API offline" banner.
app.MapGet("/api/health", async (AppDbContext db, CancellationToken ct) =>
    await db.Database.CanConnectAsync(ct)
        ? Results.Ok(new { status = "ok", database = "connected" })
        : Results.Json(new { status = "degraded", database = "unreachable" }, statusCode: 503))
    .AllowAnonymous();

// The sitemap of the public pages, in both languages, from the same list as their canonical links (Services/PublicPages.cs).
app.MapGet("/sitemap.xml", (HttpContext http) =>
{
    var baseUrl = (app.Configuration["Frontend:BaseUrl"] ?? "").TrimEnd('/');
    if (baseUrl.Length == 0) baseUrl = $"{http.Request.Scheme}://{http.Request.Host}";
    http.Response.Headers.CacheControl = "public, max-age=3600";
    return Results.Content(PublicPages.Sitemap(baseUrl), "application/xml; charset=utf-8");
}).AllowAnonymous();

if (hasFrontend)
{
    // Unknown /api paths stay JSON 404s; every other path is an Angular route, so it gets index.html.
    app.MapFallback("api/{**rest}", () => Results.Problem(statusCode: StatusCodes.Status404NotFound, title: "Not found.")).AllowAnonymous();
    // Every app route gets index.html, with the published site design written into it (Services/SiteDesignService.cs).
    app.MapFallback(async (HttpContext http, PublishedDesignCache published, SiteStatsService siteStats, CancellationToken ct) =>
    {
        var files = app.Environment.WebRootFileProvider;
        var index = files.GetFileInfo("index.html");
        string html;
        await using (var stream = index.CreateReadStream())
        using (var reader = new StreamReader(stream)) html = await reader.ReadToEndAsync(ct);
        // ?lang=, then the saved choice (cookie), then the browser's languages, then Arabic; the preview tags follow (Services/PageLanguage.cs).
        var lang = PageLanguage.Resolve(http.Request);
        var explicitLang = http.Request.Query.ContainsKey("lang");
        var baseUrl = (app.Configuration["Frontend:BaseUrl"] ?? "").TrimEnd('/');
        // The site's numbers, counted from the database (Services/SiteStats.cs): in the description, the preview and the page.
        var stats = await siteStats.TryGetAsync();
        html = PageLanguage.Apply(html, lang, baseUrl.Length == 0 ? null : $"{baseUrl}{http.Request.Path}{(explicitLang ? $"?lang={lang}" : "")}", http.Request.Path.Value, stats);
        // A public page gets its canonical link and the Arabic, English and x-default alternates (Services/PublicPages.cs).
        if (baseUrl.Length > 0 && PublicPages.Find(http.Request.Path.Value) is { } publicPath)
            html = PublicPages.Render(html, baseUrl, publicPath, explicitLang ? lang : null);
        html = SiteStatsService.Render(html, stats);
        http.Response.Headers.Vary = PageLanguage.VaryHeaders;
        // Which optional pages the menus list (Features in appsettings.json; Services/SiteFeatures.cs).
        html = SiteFeatures.Render(html, app.Configuration);
        // The app's code from Cloudflare Pages, unless this browser couldn't reach it (Services/CdnAssets.cs).
        if (CdnAssets.Origin(app.Configuration) is { } cdn && !CdnAssets.TurnedOff(http.Request)) html = CdnAssets.Render(html, cdn);
        var design = await published.GetAsync(ct);
        if (design is not null)
        {
            // The concept stylesheet has no hash in its name; its date makes the address change when it does.
            var css = files.GetFileInfo("design-concepts.css");
            html = SiteIndexHtml.Render(html, design, $"design-concepts.css?v={css.LastModified.ToUnixTimeSeconds()}");
        }
        http.Response.Headers.CacheControl = "no-cache";
        return Results.Content(html, "text/html; charset=utf-8");
    }).AllowAnonymous();
}

if (!app.Configuration.GetValue("Database:SkipInitialization", false))
    await app.InitializeDatabaseAsync();

app.Run();

static Task WriteAuthProblem(RedirectContext<CookieAuthenticationOptions> ctx, int status, string code, string title)
{
    ctx.Response.StatusCode = status;
    var problem = new ProblemDetails { Status = status, Title = title };
    problem.Extensions["code"] = code;
    return ctx.Response.WriteAsJsonAsync(problem, (System.Text.Json.JsonSerializerOptions?)null, "application/problem+json");
}

// Exposes the auto-generated Program class to WebApplicationFactory in the test project.
public partial class Program;
