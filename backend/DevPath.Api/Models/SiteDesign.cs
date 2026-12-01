namespace DevPath.Api.Models;

public enum SiteDesignStatus { Draft, Published, Archived }

/// <summary>
/// A version of the site's design, made in the owner's design studio. At most one is Published: that one is
/// written into index.html for every visitor. Publishing another archives it, so earlier versions can be restored.
/// <see cref="ConfigJson"/> is always the normalized output of Services/DesignConfigValidator, never raw input.
/// </summary>
public class SiteDesign
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string ConfigJson { get; set; } = "{}";
    public SiteDesignStatus Status { get; set; } = SiteDesignStatus.Draft;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public string? CreatedById { get; set; }
}
