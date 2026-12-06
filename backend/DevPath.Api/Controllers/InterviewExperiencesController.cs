using DevPath.Api.DTOs;
using DevPath.Api.Models;
using DevPath.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DevPath.Api.Controllers;

/// <summary>
/// Anonymous interview experiences. Reading the approved ones is public; sending one needs a sign-in (so the daily limit
/// can be counted per account), but the account is not stored with it. Moderation and question matching are for
/// administrators.
/// </summary>
[ApiController]
public class InterviewExperiencesController(InterviewExperienceService experiences) : ControllerBase
{
    /// <summary>The rate-limiter policy: a few submissions per account per day.</summary>
    public const string SubmitPolicy = "interview-experience-submit";

    [HttpGet("api/interview-experiences")]
    [AllowAnonymous]
    public Task<InterviewExperienceListDto> List([FromQuery] string? q, [FromQuery] JobRoleType? roleType, [FromQuery] JobCountry? country,
        [FromQuery] InterviewStageKind? stageKind, [FromQuery] InterviewOutcome? outcome, [FromQuery] int? questionId, CancellationToken ct) =>
        experiences.ListAsync(q, roleType, country, stageKind, outcome, questionId, ct);

    [HttpGet("api/interview-experiences/question-counts")]
    [AllowAnonymous]
    public Task<IReadOnlyList<ExperienceQuestionCountDto>> QuestionCounts(CancellationToken ct) => experiences.QuestionCountsAsync(ct);

    [HttpPost("api/interview-experiences")]
    [EnableRateLimiting(SubmitPolicy)]
    public async Task<ActionResult<SubmitExperienceResult>> Submit(SubmitExperienceRequest request, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await experiences.SubmitAsync(request, ct));

    [HttpGet("api/admin/interview-experiences")]
    [Authorize(Policy = Policies.Admin)]
    public Task<IReadOnlyList<AdminExperienceDto>> AdminList([FromQuery] ExperienceStatus? status, CancellationToken ct) =>
        experiences.AdminListAsync(status, ct);

    [HttpPost("api/admin/interview-experiences/{id:int}/review")]
    [Authorize(Policy = Policies.Admin)]
    public Task<AdminExperienceDto> Review(int id, ReviewExperienceRequest request, CancellationToken ct) =>
        experiences.ReviewAsync(id, request, ct);

    [HttpPost("api/admin/interview-experiences/{id:int}/match")]
    [Authorize(Policy = Policies.Admin)]
    public Task<AdminExperienceDto> Match(int id, CancellationToken ct) => experiences.MatchAsync(id, ct);

    [HttpPut("api/admin/interview-experiences/matches/{matchId:int}")]
    [Authorize(Policy = Policies.Admin)]
    public Task<AdminExperienceDto> UpdateMatch(int matchId, UpdateExperienceMatchRequest request, CancellationToken ct) =>
        experiences.UpdateMatchAsync(matchId, request, ct);
}
