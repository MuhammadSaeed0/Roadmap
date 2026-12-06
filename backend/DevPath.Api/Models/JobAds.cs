namespace DevPath.Api.Models;

public enum JobCountry { EG, SA, AE, KW, QA, Other }
public enum JobSource { LinkedIn, Wuzzuf, Bayt, Indeed, CompanySite }
public enum JobRoleType { Backend, Fullstack, Support, Other }

/// <summary>
/// One real junior job ad, imported by an administrator (/admin, "Job ads"). Its skills are SkillTag keys, normalised on
/// import, and feed the job-market gap report (/market-gap). Company and link stay on the server: the public report
/// shows only counts.
/// </summary>
public class JobAd
{
    public int Id { get; set; }
    public required string Title { get; set; }
    public string? CompanyName { get; set; }
    public JobCountry Country { get; set; }
    public string? City { get; set; }
    public JobSource Source { get; set; }
    /// <summary>The ad's own link; unique, so the same ad is never counted twice.</summary>
    public required string SourceUrl { get; set; }
    public DateTime PostedAt { get; set; }
    public JobRoleType RoleType { get; set; }
    public string? Seniority { get; set; }
    /// <summary>Distinct SkillTag keys.</summary>
    public List<string> Skills { get; set; } = [];
    public DateTime CollectedAt { get; set; }
}

/// <summary>A skill tag of the job ads, from SeedData/skill-tags.json (the one source of the tag-to-topic mapping).</summary>
public class SkillTag
{
    public int Id { get; set; }
    public required string Key { get; set; }
    public required string NameEn { get; set; }
    public required string NameAr { get; set; }
    /// <summary>Other names an imported ad may use, matched case-insensitively.</summary>
    public List<string> Aliases { get; set; } = [];
    public List<SkillTagTopic> Topics { get; set; } = [];
}

/// <summary>A roadmap topic that teaches a skill tag; Order is the learning order inside the tag.</summary>
public class SkillTagTopic
{
    public int SkillTagId { get; set; }
    public SkillTag SkillTag { get; set; } = null!;
    public int TopicId { get; set; }
    public Topic Topic { get; set; } = null!;
    public int Order { get; set; }
}
