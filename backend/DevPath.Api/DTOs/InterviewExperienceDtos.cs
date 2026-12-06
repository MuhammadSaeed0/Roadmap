using DevPath.Api.Models;

namespace DevPath.Api.DTOs;

public record ExperienceStageDto(string Name, InterviewStageKind Kind, int? DurationMinutes, string? Notes);
public record ExperienceTakeHomeDto(string Description, int? Hours);

/// <summary>What the form at /interview-experiences/new sends. No name, company or contact field exists.</summary>
public record SubmitExperienceRequest(
    JobCountry? Country, CompanySize? CompanySize, JobRoleType? RoleType, string? RoleTitle,
    IReadOnlyList<ExperienceStageDto>? Stages, IReadOnlyList<string>? Questions, ExperienceTakeHomeDto? TakeHome,
    InterviewOutcome? Outcome, DateOnly? InterviewedAt, bool PublishConsent);

public record SubmitExperienceResult(int Id, ExperienceStatus Status);

/// <summary>One question of an experience, with the bank question an administrator confirmed for it, if any.</summary>
public record ExperienceQuestionDto(string Text, int? QuestionId);

public record InterviewExperienceDto(
    int Id, JobCountry Country, CompanySize CompanySize, JobRoleType RoleType, string RoleTitle,
    IReadOnlyList<ExperienceStageDto> Stages, IReadOnlyList<ExperienceQuestionDto> Questions, ExperienceTakeHomeDto? TakeHome,
    InterviewOutcome Outcome, DateOnly InterviewedAt);

/// <summary>The public list: the approved experiences matching the filters, plus the totals shown at the top of the page.</summary>
public record InterviewExperienceListDto(
    IReadOnlyList<InterviewExperienceDto> Items, int ApprovedCount, DateOnly? From, DateOnly? To);

public record ExperienceQuestionCountDto(int QuestionId, int Count);

// ---------- Administration ----------

public record ExperienceMatchDto(int Id, int QuestionIndex, int QuestionId, string QuestionEn, string QuestionAr,
    double Score, ExperienceMatchStatus Status);

public record AdminExperienceDto(
    int Id, JobCountry Country, CompanySize CompanySize, JobRoleType RoleType, string RoleTitle,
    IReadOnlyList<ExperienceStageDto> Stages, IReadOnlyList<string> Questions, ExperienceTakeHomeDto? TakeHome,
    InterviewOutcome Outcome, DateOnly InterviewedAt, ExperienceStatus Status, string? ReviewReason,
    DateTime CreatedAt, IReadOnlyList<ExperienceMatchDto> Matches);

public record ReviewExperienceRequest(string? Decision, string? Reason);
public record UpdateExperienceMatchRequest(ExperienceMatchStatus? Status);
