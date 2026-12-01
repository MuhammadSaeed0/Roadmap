using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Data;
using DevPath.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

public record SiteDesignDto(int Id, string Name, JsonObject Config, string Status, DateTime CreatedAt, DateTime UpdatedAt, DateTime? PublishedAt);
public record SaveSiteDesignRequest(string? Name, JsonElement Config);

/// <summary>
/// The published design, kept in memory for every page load (index.html is served on every navigation and must not
/// wait for the database). Loaded once, cleared whenever the owner publishes, restores or resets.
/// </summary>
public class PublishedDesignCache(IServiceScopeFactory scopes)
{
    private readonly SemaphoreSlim _lock = new(1, 1);
    private volatile Holder? _holder;
    private sealed record Holder(JsonObject? Config);

    public async Task<JsonObject?> GetAsync(CancellationToken ct = default)
    {
        if (_holder is { } h) return h.Config;
        await _lock.WaitAsync(ct);
        try
        {
            if (_holder is { } again) return again.Config;
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var json = await db.SiteDesigns.AsNoTracking().Where(d => d.Status == SiteDesignStatus.Published)
                .OrderByDescending(d => d.PublishedAt).Select(d => d.ConfigJson).FirstOrDefaultAsync(ct);
            // Stored configs were validated when saved; validating again keeps a hand-edited row from reaching the page.
            var (config, _) = DesignConfigValidator.Validate(json);
            _holder = new Holder(config is null || DesignConfigValidator.IsCurrent(config) ? null : config);
            return _holder.Config;
        }
        finally { _lock.Release(); }
    }

    public void Clear() => _holder = null;
}

/// <summary>The owner's design versions: save, publish (one at a time), restore an earlier one, or go back to the default.</summary>
public class SiteDesignService(AppDbContext db, ICurrentUser user, PublishedDesignCache cache, TimeProvider clock)
{
    public async Task<List<SiteDesignDto>> ListAsync(CancellationToken ct) =>
        (await db.SiteDesigns.AsNoTracking().OrderByDescending(d => d.UpdatedAt).ToListAsync(ct)).Select(ToDto).ToList();

    public async Task<SiteDesignDto?> GetAsync(int id, CancellationToken ct) =>
        await db.SiteDesigns.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id, ct) is { } d ? ToDto(d) : null;

    public async Task<SiteDesignDto> CreateAsync(SaveSiteDesignRequest request, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var design = new SiteDesign
        {
            Name = CleanName(request.Name), ConfigJson = Normalize(request.Config), CreatedAt = now, UpdatedAt = now, CreatedById = user.Id,
        };
        db.SiteDesigns.Add(design);
        await db.SaveChangesAsync(ct);
        return ToDto(design);
    }

    /// <summary>Only drafts change in place; a published or archived version is kept as it was (save a copy instead).</summary>
    public async Task<SiteDesignDto?> UpdateAsync(int id, SaveSiteDesignRequest request, CancellationToken ct)
    {
        var design = await db.SiteDesigns.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (design is null) return null;
        if (design.Status != SiteDesignStatus.Draft) throw new ApiProblemException(409, "design_not_draft", "Only drafts can be changed. Save a copy instead.");
        design.Name = CleanName(request.Name);
        design.ConfigJson = Normalize(request.Config);
        design.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
        return ToDto(design);
    }

    public async Task<SiteDesignDto?> PublishAsync(int id, CancellationToken ct)
    {
        var design = await db.SiteDesigns.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (design is null) return null;
        var now = clock.GetUtcNow().UtcDateTime;
        foreach (var live in await db.SiteDesigns.Where(d => d.Status == SiteDesignStatus.Published && d.Id != id).ToListAsync(ct))
        {
            live.Status = SiteDesignStatus.Archived;
            live.UpdatedAt = now;
        }
        design.Status = SiteDesignStatus.Published;
        design.PublishedAt = now;
        design.UpdatedAt = now;
        await db.SaveChangesAsync(ct);
        cache.Clear();
        return ToDto(design);
    }

    /// <summary>Back to the design styles.css draws: the live version is archived, so it can be restored later.</summary>
    public async Task ResetAsync(CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        foreach (var live in await db.SiteDesigns.Where(d => d.Status == SiteDesignStatus.Published).ToListAsync(ct))
        {
            live.Status = SiteDesignStatus.Archived;
            live.UpdatedAt = now;
        }
        await db.SaveChangesAsync(ct);
        cache.Clear();
    }

    public async Task<bool> DeleteAsync(int id, CancellationToken ct)
    {
        var design = await db.SiteDesigns.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (design is null) return false;
        if (design.Status == SiteDesignStatus.Published) throw new ApiProblemException(409, "design_is_live", "The live design can't be deleted. Publish another one or go back to the default first.");
        db.SiteDesigns.Remove(design);
        await db.SaveChangesAsync(ct);
        return true;
    }

    private static string Normalize(JsonElement config)
    {
        var (clean, errors) = DesignConfigValidator.Validate(config.ValueKind == JsonValueKind.Object ? config.GetRawText() : null);
        if (clean is null) throw new ApiProblemException(400, "invalid_design", "The design has invalid values: " + string.Join("; ", errors));
        return clean.ToJsonString();
    }

    private static string CleanName(string? name)
    {
        var trimmed = (name ?? "").Trim();
        return trimmed.Length == 0 ? "Design" : trimmed.Length > 80 ? trimmed[..80] : trimmed;
    }

    private static SiteDesignDto ToDto(SiteDesign d) =>
        new(d.Id, d.Name, DesignConfigValidator.Validate(d.ConfigJson).Config ?? (JsonObject)DesignConfigValidator.Current.DeepClone(),
            d.Status.ToString(), d.CreatedAt, d.UpdatedAt, d.PublishedAt);
}

/// <summary>
/// Writes the published design into index.html, so a visitor's first paint is already in that design: the CSS
/// variables, the attributes on html, the concept stylesheet and the config the app reads (no extra request, no flash).
/// </summary>
public static class SiteIndexHtml
{
    public static string Render(string indexHtml, JsonObject? design, string stylesheetHref)
    {
        if (design is null) return indexHtml;
        var attrs = string.Concat(DesignConfigValidator.HtmlAttributes(design).Select(a => $" {a.Name}=\"{WebUtility.HtmlEncode(a.Value)}\""));
        // The default JSON encoder escapes <, > and &, so the config can't close the script element.
        var json = JsonSerializer.Serialize(design);
        var head = new StringBuilder()
            .Append("<style id=\"site-design\">").Append(DesignConfigValidator.Css(design)).Append("</style>")
            .Append("<link id=\"site-design-css\" rel=\"stylesheet\" href=\"").Append(WebUtility.HtmlEncode(stylesheetHref)).Append("\">")
            .Append("<script type=\"application/json\" id=\"site-design-config\">").Append(json).Append("</script>")
            .ToString();
        var html = indexHtml;
        var htmlTag = html.IndexOf("<html", StringComparison.OrdinalIgnoreCase);
        if (htmlTag >= 0) html = html.Insert(htmlTag + "<html".Length, attrs);
        var headEnd = html.IndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        return headEnd >= 0 ? html.Insert(headEnd, head) : html;
    }
}
