using DevPath.Api.DTOs;
using DevPath.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DevPath.Api.Controllers;

[ApiController]
public class PeerReviewsController(PeerReviewService reviews) : ControllerBase
{
    /// <summary>Open requests I can review, my requests, and the reviews I'm doing, plus the rubric's criteria.</summary>
    [HttpGet("api/review-requests")]
    public Task<ReviewRequestListsDto> List(CancellationToken ct) => reviews.ListAsync(ct);

    /// <summary>The number of open requests I can review, for the menu badge.</summary>
    [HttpGet("api/review-requests/open-count")]
    public async Task<OpenReviewCountDto> OpenCount(CancellationToken ct) => new(await reviews.OpenCountAsync(ct));

    [HttpGet("api/projects/{projectId:int}/review-request")]
    public async Task<ActionResult<ReviewRequestDto>> Latest(int projectId, CancellationToken ct) =>
        await reviews.LatestForProjectAsync(projectId, ct) is { } r ? r : NoContent();

    [HttpPost("api/projects/{projectId:int}/review-request")]
    public Task<ReviewRequestDto> RequestReview(int projectId, CancellationToken ct) => reviews.RequestAsync(projectId, ct);

    /// <summary>My review requests for a project, newest first.</summary>
    [HttpGet("api/projects/{projectId:int}/review-requests")]
    public Task<IReadOnlyList<ReviewRequestDto>> ForProject(int projectId, CancellationToken ct) => reviews.ForProjectAsync(projectId, ct);

    [HttpPost("api/projects/{projectId:int}/review-requests")]
    public Task<ReviewRequestDto> Create(int projectId, CancellationToken ct) => reviews.RequestAsync(projectId, ct);

    /// <summary>Admin: every request, optionally of one status.</summary>
    [HttpGet("api/admin/review-requests")]
    [Authorize(Policy = Policies.Admin)]
    public Task<ReviewRequestListsDto> AdminList([FromQuery] string? status, CancellationToken ct) => reviews.AdminListAsync(status, ct);

    /// <summary>Admin: reject a request ("cancel") or put it back in the open list ("reopen").</summary>
    [HttpPatch("api/admin/review-requests/{id:int}")]
    [Authorize(Policy = Policies.Admin)]
    public Task<ReviewRequestDto> AdminUpdate(int id, AdminReviewUpdate body, CancellationToken ct) => reviews.AdminUpdateAsync(id, body, ct);

    [HttpGet("api/guided-projects/{guidedProjectId:int}/review-request")]
    public async Task<ActionResult<ReviewRequestDto>> LatestGuided(int guidedProjectId, CancellationToken ct) =>
        await reviews.LatestForGuidedAsync(guidedProjectId, ct) is { } r ? r : NoContent();

    [HttpPost("api/guided-projects/{guidedProjectId:int}/review-request")]
    public Task<ReviewRequestDto> RequestGuidedReview(int guidedProjectId, CancellationToken ct) => reviews.RequestGuidedAsync(guidedProjectId, ct);

    [HttpPost("api/review-requests/{id:int}/claim")]
    public Task<ReviewRequestDto> Claim(int id, CancellationToken ct) => reviews.ClaimAsync(id, ct);

    [HttpPost("api/review-requests/{id:int}/release")]
    public Task<ReviewRequestDto> Release(int id, CancellationToken ct) => reviews.ReleaseAsync(id, ct);

    [HttpPut("api/review-requests/{id:int}/review")]
    public Task<ReviewRequestDto> Submit(int id, SubmitReviewRequest body, CancellationToken ct) => reviews.SubmitAsync(id, body, ct);

    [HttpDelete("api/review-requests/{id:int}")]
    public async Task<IActionResult> Cancel(int id, CancellationToken ct)
    {
        await reviews.CancelAsync(id, ct);
        return NoContent();
    }
}
