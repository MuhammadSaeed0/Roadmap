using DevPath.Api.DTOs;
using DevPath.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace DevPath.Api.Controllers;

/// <summary>YouTube videos for topics. Suggestions are shared; added videos and watched/saved flags are per account.</summary>
[ApiController]
[Route("api")]
public class VideosController(TopicVideoService videos, TrackContext tracks) : ControllerBase
{
    [HttpGet("topics/{topicId:int}/videos")]
    public Task<TopicVideosDto> List(int topicId, CancellationToken ct) => videos.GetAsync(topicId, ct);

    /// <summary>Every curated video, organised by roadmap phase and topic. Language: English or Arabic (omit for both).</summary>
    [HttpGet("videos/library")]
    public async Task<VideoLibraryDto> Library([FromQuery] Models.VideoLanguage? language, CancellationToken ct, [FromQuery] bool all = false) =>
        await videos.LibraryAsync(language, ct, await tracks.TopicIdsAsync(all, ct));

    /// <summary>Phases and topics with their video counts, no videos: the small first response of the videos page.</summary>
    [HttpGet("videos/library/outline")]
    public async Task<VideoOutlineDto> Outline(CancellationToken ct, [FromQuery] bool all = false) =>
        await videos.OutlineAsync(ct, await tracks.TopicIdsAsync(all, ct));

    /// <summary>One phase's videos by topic, loaded when the phase is opened.</summary>
    [HttpGet("videos/library/phases/{phaseId:int}")]
    public async Task<IReadOnlyList<VideoLibraryTopicDto>> Phase(int phaseId, CancellationToken ct, [FromQuery] bool all = false) =>
        await videos.PhaseVideosAsync(phaseId, ct, await tracks.TopicIdsAsync(all, ct));

    /// <summary>Videos whose topic, title or channel matches the search, by phase and topic.</summary>
    [HttpGet("videos/library/search")]
    public async Task<IReadOnlyList<VideoLibraryPhaseDto>> Search([FromQuery] string? q, CancellationToken ct, [FromQuery] bool all = false) =>
        await videos.SearchLibraryAsync(q ?? "", ct, await tracks.TopicIdsAsync(all, ct));

    [HttpGet("project-tasks/{taskId:int}/videos")]
    public Task<TaskVideosDto> ListForTask(int taskId, CancellationToken ct) => videos.GetForTaskAsync(taskId, ct);

    [HttpPost("topics/{topicId:int}/videos")]
    public async Task<ActionResult<TopicVideoDto>> Add(int topicId, AddTopicVideoRequest request, CancellationToken ct)
    {
        var video = await videos.AddAsync(topicId, request.Url!, ct);
        return CreatedAtAction(nameof(List), new { topicId }, video);
    }

    [HttpDelete("topic-videos/{id:int}")]
    public async Task<IActionResult> Remove(int id, CancellationToken ct)
    {
        await videos.RemoveAsync(id, ct);
        return NoContent();
    }

    /// <summary>The videos you saved, newest first, with the topic each was saved from.</summary>
    [HttpGet("videos/saved")]
    public Task<IReadOnlyList<SavedVideoDto>> Saved(CancellationToken ct) => videos.SavedAsync(ct);

    [HttpPut("videos/{videoId}/progress")]
    public Task<VideoProgressDto> SetProgress(string videoId, UpdateVideoProgressRequest request, CancellationToken ct) =>
        videos.SetProgressAsync(videoId, request, ct);
}
