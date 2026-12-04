using DevPath.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DevPath.Api.Controllers;

/// <summary>
/// Public: the site's numbers (phases, topics, exercises, challenges, projects, interview questions, videos), counted
/// from the database. index.html already carries them; this is for the Angular dev server, which serves its own copy.
/// </summary>
[ApiController]
[AllowAnonymous]
public class SiteStatsController(SiteStatsService stats) : ControllerBase
{
    [HttpGet("api/site-stats")]
    [ResponseCache(Duration = 600, Location = ResponseCacheLocation.Any)]
    public Task<SiteStatsDto> Get() => stats.GetAsync();
}
