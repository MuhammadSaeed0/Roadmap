using DevPath.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DevPath.Api.Controllers;

public record UnsubscribeRequest(string? Token);

/// <summary>
/// The weekly email's unsubscribe link. It works without signing in: the signed token names the account, and the only
/// thing it can do is turn the weekly email off. A POST from the page, not the link itself, so mail scanners that open
/// links can't unsubscribe anyone by accident.
/// </summary>
[ApiController]
[Route("api/digest")]
public class DigestController(WeeklyDigestSender digest) : ControllerBase
{
    [HttpPost("unsubscribe")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthRateLimit.Policy)]
    public async Task<IActionResult> Unsubscribe(UnsubscribeRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Token) || request.Token.Length > 2000 || !await digest.UnsubscribeAsync(request.Token, ct))
            throw new ApiProblemException(400, "invalid_unsubscribe_link", "This unsubscribe link isn't valid. Turn the weekly email off in Settings instead.");
        return NoContent();
    }
}
