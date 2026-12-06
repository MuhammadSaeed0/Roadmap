using System.Text.Json;
using DevPath.Api.Models;
using DevPath.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DevPath.Api.Controllers;

/// <summary>
/// The job-market gap report. The report itself is public (/market-gap and /jobs show it to visitors): counts only, no
/// company or ad link. The learner's own gaps need a sign-in, and importing ads is for administrators.
/// </summary>
[ApiController]
public class MarketGapController(MarketGapService gaps) : ControllerBase
{
    [HttpGet("api/market-gap")]
    [AllowAnonymous]
    public Task<MarketGapDto> Report([FromQuery] JobCountry? country, [FromQuery] JobRoleType? roleType, CancellationToken ct) =>
        gaps.ReportAsync(country, roleType, ct);

    [HttpGet("api/market-gap/mine")]
    public Task<MarketGapMineDto> Mine(CancellationToken ct) => gaps.MineAsync(ct);

    /// <summary>A JSON array of ads. Each row is checked on its own: good rows are saved, bad ones come back with their reasons.</summary>
    [HttpPost("api/admin/job-ads/import")]
    [Authorize(Policy = Policies.Admin)]
    [RequestSizeLimit(5_000_000)]
    public Task<JobAdImportResult> Import([FromBody] JsonElement[] rows, CancellationToken ct) => gaps.ImportAsync(rows, ct);
}
