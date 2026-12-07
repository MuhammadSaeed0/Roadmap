using DevPath.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace DevPath.Api.Controllers;

public record DemoLoginRequest(string? Email, string? Password);

/// <summary>What sign-in and refresh return. The refresh token is never in the body: it travels only in the cookie.</summary>
public record DemoTokenResponse(string AccessToken, int ExpiresIn, DemoUserDto User);

public record DemoUserDto(string Email, string Name);

public record DemoProjectDto(int Id, string Name, int OpenTasks);

/// <summary>
/// The token endpoints of the login demo (/demo/login-flow) and of the lessons that teach it. Not the site's own
/// sign-in (/api/auth/login), which uses a cookie session and is unchanged.
///
/// POST /api/demo/auth/token    {email, password} → 200 {accessToken, expiresIn, user} + refresh cookie, or 401
/// POST /api/demo/auth/refresh  (refresh cookie)  → 200 {accessToken, expiresIn, user} + a new refresh cookie, or 401
/// POST /api/demo/auth/logout   (refresh cookie)  → 204, the refresh token revoked and the cookie deleted
/// GET  /api/demo/projects      (Bearer token)    → 200 the demo projects, or 401 when the token is missing or expired
/// </summary>
[ApiController]
public class DemoAuthController(DemoTokenService tokens, IWebHostEnvironment environment) : ControllerBase
{
    [HttpPost("api/demo/auth/token")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthRateLimit.Policy)]
    public ActionResult<DemoTokenResponse> Token(DemoLoginRequest request)
    {
        var emailOk = string.Equals(request.Email?.Trim(), DemoAuth.Email, StringComparison.OrdinalIgnoreCase);
        // Same answer for a wrong email and a wrong password.
        if (!emailOk || request.Password != DemoAuth.Password)
            throw new ApiProblemException(401, "invalid_credentials", "The email or password is incorrect.");
        return Issue();
    }

    [HttpPost("api/demo/auth/refresh")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthRateLimit.Policy)]
    public ActionResult<DemoTokenResponse> Refresh()
    {
        if (!tokens.Redeem(Request.Cookies[DemoAuth.RefreshCookie]))
        {
            // Returned, not thrown: an error handler may clear the response, and the cookie deletion must reach the browser.
            DeleteCookie();
            var problem = new ProblemDetails { Status = 401, Title = "The session has ended. Sign in again." };
            problem.Extensions["code"] = "refresh_failed";
            return new ObjectResult(problem) { StatusCode = 401, ContentTypes = { "application/problem+json" } };
        }
        return Issue();
    }

    [HttpPost("api/demo/auth/logout")]
    [AllowAnonymous]
    public IActionResult Logout()
    {
        tokens.Revoke(Request.Cookies[DemoAuth.RefreshCookie]);
        DeleteCookie();
        return NoContent();
    }

    [HttpGet("api/demo/projects")]
    [Authorize(Policy = DemoAuth.Policy)]
    public IReadOnlyList<DemoProjectDto> Projects() =>
    [
        new(1, "Website redesign", 4),
        new(2, "Mobile app launch", 7),
        new(3, "Customer portal", 2),
    ];

    private DemoTokenResponse Issue()
    {
        var (refresh, expires) = tokens.CreateRefreshToken();
        Response.Cookies.Append(DemoAuth.RefreshCookie, refresh, CookieOptions(expires));
        return new DemoTokenResponse(tokens.CreateAccessToken(), (int)DemoAuth.AccessTokenLifetime.TotalSeconds,
            new DemoUserDto(DemoAuth.Email, DemoAuth.Name));
    }

    private void DeleteCookie() => Response.Cookies.Delete(DemoAuth.RefreshCookie, CookieOptions(null));

    /// <summary>HttpOnly (scripts can't read it), Strict (no cross-site sends), and only for /api/demo/auth.</summary>
    private CookieOptions CookieOptions(DateTimeOffset? expires) => new()
    {
        HttpOnly = true,
        // The live site is HTTPS only; local development runs on plain http://localhost.
        Secure = environment.IsProduction() || Request.IsHttps,
        SameSite = SameSiteMode.Strict,
        Path = DemoAuth.CookiePath,
        Expires = expires,
        IsEssential = true,
    };
}
