using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace DevPath.Api.Services;

/// <summary>
/// The server's copy of frontend core/design/design.model.ts. A design's values end up as CSS inside index.html
/// for every visitor, so nothing is accepted unless it is a known key with a value from a closed list: colours are
/// #rrggbb, numbers are clamped, everything else is an enum. Anything else is refused (400), not silently dropped,
/// so the studio shows the owner what was wrong.
/// </summary>
public static partial class DesignConfigValidator
{
    public const int MaxJsonLength = 8_000;

    public static readonly string[] TokenKeys =
        ["bg", "surface", "surface-2", "surface-3", "border", "border-strong", "text", "text-2", "muted",
         "accent", "accent-hover", "accent-soft", "accent-text", "on-accent"];
    public static readonly string[] Sections = ["facts", "steps", "features", "tracks", "audience", "final"];

    private static readonly Dictionary<string, string[]> Enums = new()
    {
        ["concept"] = ["current", "editorial", "instrument", "journey"],
        ["font"] = ["default", "serif-headings", "mono-figures"],
        ["density"] = ["compact", "regular", "airy"],
        ["shadow"] = ["none", "soft", "raised"],
        ["nav"] = ["topbar", "sidebar", "rail"],
        ["hero"] = ["art", "editorial", "code", "map"],
        ["dashboard"] = ["standard", "focus", "grid", "timeline"],
        ["topic"] = ["standard", "reading", "split"],
    };
    private static readonly Dictionary<string, (int Min, int Max)> Numbers = new() { ["scale"] = (90, 115), ["radius"] = (0, 24) };
    private static readonly string[] Flags = ["motion", "skins"];

    /// <summary>The site as styles.css draws it: publishing this changes nothing.</summary>
    public static readonly JsonObject Current = new()
    {
        ["concept"] = "current", ["light"] = new JsonObject(), ["dark"] = new JsonObject(), ["font"] = "default",
        ["scale"] = 100, ["radius"] = 16, ["density"] = "regular", ["shadow"] = "soft", ["motion"] = true, ["skins"] = true,
        ["nav"] = "topbar", ["hero"] = "art",
        ["sections"] = new JsonArray(Sections.Select(id => (JsonNode)new JsonObject { ["id"] = id, ["visible"] = true }).ToArray()),
        ["dashboard"] = "standard", ["topic"] = "standard",
    };

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex Hex();

    /// <summary>Validates a design and returns it complete and normalized, or the list of problems.</summary>
    public static (JsonObject? Config, List<string> Errors) Validate(string? json)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(json) || json.Length > MaxJsonLength) return (null, ["config: missing or too large"]);
        JsonObject input;
        try { input = JsonNode.Parse(json) as JsonObject ?? throw new JsonException(); }
        catch (JsonException) { return (null, ["config: not a JSON object"]); }

        var output = (JsonObject)Current.DeepClone();
        foreach (var (key, value) in input)
        {
            if (Enums.TryGetValue(key, out var allowed))
            {
                if (value is JsonValue v && v.TryGetValue<string>(out var s) && allowed.Contains(s)) output[key] = s;
                else errors.Add($"{key}: must be one of {string.Join(", ", allowed)}");
            }
            else if (Numbers.TryGetValue(key, out var range))
            {
                if (value is JsonValue v && v.TryGetValue<double>(out var d) && double.IsFinite(d) && d >= range.Min && d <= range.Max)
                    output[key] = (int)Math.Round(d);
                else errors.Add($"{key}: must be a number from {range.Min} to {range.Max}");
            }
            else if (Flags.Contains(key))
            {
                if (value is JsonValue v && v.TryGetValue<bool>(out var b)) output[key] = b;
                else errors.Add($"{key}: must be true or false");
            }
            else if (key is "light" or "dark")
            {
                if (value is not JsonObject set) { errors.Add($"{key}: must be an object of colours"); continue; }
                var clean = new JsonObject();
                foreach (var (token, colour) in set)
                {
                    if (!TokenKeys.Contains(token)) errors.Add($"{key}.{token}: unknown colour");
                    else if (colour is JsonValue cv && cv.TryGetValue<string>(out var hex) && Hex().IsMatch(hex)) clean[token] = hex.ToLowerInvariant();
                    else errors.Add($"{key}.{token}: must be a #rrggbb colour");
                }
                output[key] = clean;
            }
            else if (key == "sections")
            {
                if (value is not JsonArray list) { errors.Add("sections: must be a list"); continue; }
                var seen = new List<string>();
                var clean = new JsonArray();
                foreach (var item in list)
                {
                    var id = item?["id"]?.GetValueKind() == JsonValueKind.String ? item["id"]!.GetValue<string>() : null;
                    if (id is null || !Sections.Contains(id) || seen.Contains(id)) { errors.Add($"sections: unknown or repeated section '{id}'"); continue; }
                    var visibleNode = item!["visible"];
                    if (visibleNode is not null && visibleNode.GetValueKind() is not (JsonValueKind.True or JsonValueKind.False))
                    { errors.Add($"sections.{id}.visible: must be true or false"); continue; }
                    seen.Add(id);
                    clean.Add(new JsonObject { ["id"] = id, ["visible"] = visibleNode?.GetValue<bool>() ?? true });
                }
                foreach (var id in Sections.Except(seen)) clean.Add(new JsonObject { ["id"] = id, ["visible"] = true });
                output[key] = clean;
            }
            else errors.Add($"{key}: unknown setting");
        }
        return errors.Count > 0 ? (null, errors) : (output, errors);
    }

    public static bool IsCurrent(JsonObject config) => JsonNode.DeepEquals(config, Current);

    /// <summary>The same CSS as designCss() in the frontend, from a validated config only.</summary>
    public static string Css(JsonObject c)
    {
        static string Vars(JsonObject set) => string.Concat(set.Select(p => $"--{p.Key}:{p.Value!.GetValue<string>()};"));
        var r = c["radius"]!.GetValue<int>();
        string Px(double f) => Math.Max(0, (int)Math.Round(r * f, MidpointRounding.AwayFromZero)).ToString(CultureInfo.InvariantCulture);
        var sb = new StringBuilder();
        sb.Append($":root[data-design]{{font-size:{c["scale"]!.GetValue<int>()}%;--radius:{r}px;--radius-sm:{Px(0.62)}px;--radius-xs:{Px(0.44)}px;}}");
        sb.Append($":root[data-design]:not([data-theme='dark']){{{Vars(c["light"]!.AsObject())}}}");
        sb.Append($":root[data-design][data-theme='dark']{{{Vars(c["dark"]!.AsObject())}}}");
        return sb.ToString();
    }

    /// <summary>The attributes the DesignService sets on html, so the first paint already has them.</summary>
    public static IEnumerable<(string Name, string Value)> HtmlAttributes(JsonObject c) =>
    [
        ("data-design", "1"), ("data-concept", Str(c, "concept")), ("data-nav", Str(c, "nav")), ("data-dash", Str(c, "dashboard")),
        ("data-topic-layout", Str(c, "topic")), ("data-density", Str(c, "density")), ("data-shadow", Str(c, "shadow")),
        ("data-motion", c["motion"]!.GetValue<bool>() ? "on" : "off"), ("data-font", Str(c, "font")),
    ];

    private static string Str(JsonObject c, string key) => c[key]!.GetValue<string>();
}
