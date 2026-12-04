using DevPath.Api.DTOs;
using DevPath.Api.Models;
using DevPath.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace DevPath.Api.Controllers;

[ApiController]
[Route("api/interviews")]
public class InterviewsController(InterviewService interviews, TrackContext tracks) : ControllerBase
{
    /// <param name="rating">NeedReview, Partial, Confident or "unrated".</param>
    [HttpGet]
    public async Task<InterviewListDto> List([FromQuery] InterviewCategory? category, [FromQuery] int? topicId,
        [FromQuery] string? rating, CancellationToken ct, [FromQuery] bool all = false) =>
        await interviews.ListAsync(category, topicId, rating, ct, await tracks.TopicIdsAsync(all || topicId != null, ct));

    /// <summary>The category counters only: a few hundred bytes instead of every question.</summary>
    [HttpGet("counts")]
    public async Task<IReadOnlyList<InterviewCategoryStatsDto>> Counts(CancellationToken ct, [FromQuery] bool all = false) =>
        await interviews.CountsAsync(ct, await tracks.TopicIdsAsync(all, ct));

    /// <summary>One page (20 by default, 50 at most) of questions, filtered and searched on the server.</summary>
    [HttpGet("page")]
    public async Task<InterviewPageDto> Page([FromQuery] InterviewPageQuery query, CancellationToken ct, [FromQuery] bool all = false) =>
        await interviews.PageAsync(query, ct, await tracks.TopicIdsAsync(all || query.TopicId != null, ct));

    /// <summary>Id, category and difficulty of every question, for the mock interview.</summary>
    [HttpGet("brief")]
    public async Task<IReadOnlyList<InterviewBriefDto>> Brief(CancellationToken ct, [FromQuery] bool all = false) =>
        await interviews.BriefAsync(ct, await tracks.TopicIdsAsync(all, ct));

    /// <summary>Full questions by id (?ids=3&ids=8), in that order; the mock interview reads the ones it picked.</summary>
    [HttpGet("by-ids")]
    public Task<IReadOnlyList<InterviewQuestionDto>> ByIds([FromQuery] int[] ids, CancellationToken ct) => interviews.ByIdsAsync(ids, ct);

    [HttpGet("{id:int}")]
    public Task<InterviewQuestionDto> Get(int id, CancellationToken ct) => interviews.GetAsync(id, ct);

    [HttpPut("{id:int}/progress")]
    public Task<InterviewQuestionDto> Rate(int id, RateInterviewRequest request, CancellationToken ct) =>
        interviews.RateAsync(id, request.Rating!.Value, ct);
}
