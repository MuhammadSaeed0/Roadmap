using DevPath.Api.DTOs;
using DevPath.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace DevPath.Api.Controllers;

/// <summary>Interview-English progress of the signed-in account (the recordings stay in the browser).</summary>
[ApiController]
[Route("api/interview-english")]
public class InterviewEnglishController(InterviewEnglishService english) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<InterviewEnglishProgressDto>> List(CancellationToken ct) => english.ListAsync(ct);

    [HttpPut("{exerciseId}/attempt")]
    public Task<InterviewEnglishProgressDto> Attempt(string exerciseId, InterviewEnglishAttemptRequest? request, CancellationToken ct) =>
        english.RecordAttemptAsync(exerciseId, request?.LastAttemptAt, request?.Criteria, ct);

    [HttpPut("{exerciseId}/criteria")]
    public Task<InterviewEnglishProgressDto> Criteria(string exerciseId, InterviewEnglishCriteriaRequest request, CancellationToken ct) =>
        english.SetCriteriaAsync(exerciseId, request.Criteria ?? [], ct);
}
