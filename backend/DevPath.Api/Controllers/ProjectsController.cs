using DevPath.Api.DTOs;
using DevPath.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace DevPath.Api.Controllers;

[ApiController]
[Route("api")]
public class ProjectsController(ProjectService projects, ProjectLinksService links) : ControllerBase
{
    [HttpGet("projects")]
    public Task<IReadOnlyList<ProjectSummaryDto>> GetProjects(CancellationToken ct) => projects.GetSummariesAsync(ct);

    [HttpGet("projects/{id:int}")]
    public Task<ProjectDetailDto> GetProject(int id, CancellationToken ct) => projects.GetDetailAsync(id, ct);

    [HttpGet("projects/{id:int}/tasks")]
    public Task<IReadOnlyList<ProjectTaskDto>> GetTasks(int id, CancellationToken ct) => projects.GetTasksAsync(id, ct);

    /// <summary>Saves the repository and live links together (one row); a new live link is checked right away.</summary>
    [HttpPut("projects/{id:int}/repository")]
    public Task<ProjectLinksDto> SetRepository(int id, UpdateRepositoryRequest request, CancellationToken ct) =>
        links.SaveAsync(id, request.RepositoryUrl, request.LiveUrl, ct);

    /// <summary>Sends a HEAD request (10 s timeout) to the saved live link and stores up | down | unknown.</summary>
    [HttpPost("projects/{id:int}/live-check")]
    public Task<ProjectLinksDto> LiveCheck(int id, CancellationToken ct) => links.CheckAsync(id, ct);

    /// <summary>The learner's opt-in to list this project on /showcase.</summary>
    [HttpPut("projects/{id:int}/showcase")]
    public Task<ProjectLinksDto> SetShowcase(int id, UpdateShowcaseRequest request, CancellationToken ct) =>
        links.SetShowcaseAsync(id, request.Show!.Value, ct);

    /// <summary>Public: learners' reviewed projects with a live link, listed by their own choice.</summary>
    [HttpGet("showcase")]
    [Microsoft.AspNetCore.Authorization.AllowAnonymous]
    public Task<IReadOnlyList<ShowcaseProjectDto>> Showcase(CancellationToken ct) => links.ShowcaseAsync(ct);

    [HttpPut("projects/{id:int}/portfolio/{itemId:int}")]
    public Task<PortfolioItemDto> SetPortfolioCheck(int id, int itemId, UpdatePortfolioCheckRequest request, CancellationToken ct) =>
        projects.SetPortfolioCheckAsync(id, itemId, request.IsDone!.Value, ct);

    [HttpPut("project-tasks/{id:int}/progress")]
    public Task<ProjectTaskDto> UpdateTaskProgress(int id, UpdateProjectTaskProgressRequest request, CancellationToken ct) =>
        projects.UpdateTaskProgressAsync(id, request, ct);
}
