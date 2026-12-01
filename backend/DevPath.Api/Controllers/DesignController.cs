using DevPath.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DevPath.Api.Controllers;

/// <summary>
/// The site design studio. Every endpoint is for the main administrator only (Policies.Owner, checked against the
/// database on each request); other administrators and learners get 403, anonymous visitors 401. Visitors never call
/// this: the published design reaches them inside index.html.
/// </summary>
[ApiController]
[Route("api/design")]
[Authorize(Policy = Policies.Owner)]
public class DesignController(SiteDesignService designs) : ControllerBase
{
    [HttpGet("versions")]
    public Task<List<SiteDesignDto>> List(CancellationToken ct) => designs.ListAsync(ct);

    [HttpGet("versions/{id:int}")]
    public async Task<ActionResult<SiteDesignDto>> Get(int id, CancellationToken ct) =>
        await designs.GetAsync(id, ct) is { } d ? d : NotFound();

    [HttpPost("versions")]
    public async Task<ActionResult<SiteDesignDto>> Create(SaveSiteDesignRequest request, CancellationToken ct)
    {
        var created = await designs.CreateAsync(request, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("versions/{id:int}")]
    public async Task<ActionResult<SiteDesignDto>> Update(int id, SaveSiteDesignRequest request, CancellationToken ct) =>
        await designs.UpdateAsync(id, request, ct) is { } d ? d : NotFound();

    /// <summary>Makes this version the live design; the one before it is archived (and can be published again).</summary>
    [HttpPost("versions/{id:int}/publish")]
    public async Task<ActionResult<SiteDesignDto>> Publish(int id, CancellationToken ct) =>
        await designs.PublishAsync(id, ct) is { } d ? d : NotFound();

    [HttpDelete("versions/{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct) =>
        await designs.DeleteAsync(id, ct) ? NoContent() : NotFound();

    /// <summary>Back to the original design for every visitor.</summary>
    [HttpPost("reset")]
    public async Task<IActionResult> Reset(CancellationToken ct)
    {
        await designs.ResetAsync(ct);
        return NoContent();
    }
}
