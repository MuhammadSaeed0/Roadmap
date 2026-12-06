namespace DevPath.Api.Models;

public enum CompanySize { Small, Mid, Large, Unknown }
public enum InterviewStageKind { Screening, Technical, Hr, TakeHome, Final }
public enum InterviewOutcome { Offer, Rejected, NoAnswer, Pending }
public enum ExperienceStatus { Pending, Approved, Rejected }
public enum ExperienceMatchStatus { Suggested, Confirmed, Dismissed }

/// <summary>
/// One real interview, told anonymously (/interview-experiences/new). There is deliberately no company name, no
/// account id and no personal data column: the submitter is not stored at all. Stages, questions and the take-home
/// are JSON. Every submission starts Pending; only Approved ones are public.
/// </summary>
public class InterviewExperience
{
    public int Id { get; set; }
    public JobCountry Country { get; set; }
    public CompanySize CompanySize { get; set; }
    public JobRoleType RoleType { get; set; }
    public required string RoleTitle { get; set; }
    /// <summary>JSON array of {name, kind, durationMinutes, notes}.</summary>
    public required string Stages { get; set; }
    /// <summary>JSON array of strings.</summary>
    public required string Questions { get; set; }
    /// <summary>JSON {description, hours}, or null.</summary>
    public string? TakeHome { get; set; }
    public InterviewOutcome Outcome { get; set; }
    public DateOnly InterviewedAt { get; set; }
    public bool PublishConsent { get; set; }
    public ExperienceStatus Status { get; set; }
    /// <summary>The administrator's optional reason when rejecting.</summary>
    public string? ReviewReason { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }

    public List<ExperienceQuestionMatch> Matches { get; set; } = [];
}

/// <summary>
/// A suggested link between one question of an experience (by its index) and a question of the bank, found by text
/// similarity. Only the pairs an administrator confirmed are counted on /interviews.
/// </summary>
public class ExperienceQuestionMatch
{
    public int Id { get; set; }
    public int ExperienceId { get; set; }
    public InterviewExperience Experience { get; set; } = null!;
    public int QuestionIndex { get; set; }
    public int InterviewQuestionId { get; set; }
    public InterviewQuestion InterviewQuestion { get; set; } = null!;
    public double Score { get; set; }
    public ExperienceMatchStatus Status { get; set; }
}
