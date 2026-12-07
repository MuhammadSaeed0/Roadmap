using System.Collections.Concurrent;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace DevPath.Api.Services;

// ---------------------------------------------------------------------------
// The login demo of the lessons "Login and logout end to end", "Interceptors, guards and protected routes" and
// "Refresh tokens and 401 handling" (/demo/login-flow). It runs the flow the lessons teach: a short-lived JWT access
// token kept in memory by the Angular app, and a refresh token in an HttpOnly cookie that is replaced on every use.
//
// It is separate from the site's own sign-in on purpose: one fixed demo account, no database, its own scheme
// ("DemoJwt") and a signing key made at start-up, so nothing here can open a real account or the site's API.
// ---------------------------------------------------------------------------

public static class DemoAuth
{
    /// <summary>The authentication scheme and authorization policy of the demo's protected endpoints.</summary>
    public const string Scheme = "DemoJwt";
    public const string Policy = "demo";
    public const string Issuer = "devpath-demo";
    public const string Audience = "devpath-demo";
    /// <summary>The refresh cookie. Sent only to /api/demo/auth, so no other request carries it.</summary>
    public const string RefreshCookie = "demo.refresh";
    public const string CookiePath = "/api/demo/auth";

    /// <summary>The demo account, shown on the demo's sign-in page.</summary>
    public const string Email = "demo@devpath.dev";
    public const string Password = "Demo1234";
    public const string Name = "Demo learner";

    /// <summary>Short on purpose, so a visitor sees the token expire and refresh within a minute.</summary>
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromSeconds(30);
    public static readonly TimeSpan RefreshTokenLifetime = TimeSpan.FromMinutes(30);
}

/// <summary>The signing key, made once per start-up: a restart simply signs every demo visitor out.</summary>
public sealed class DemoAuthKeys
{
    public SymmetricSecurityKey SigningKey { get; } = new(RandomNumberGenerator.GetBytes(32));
}

/// <summary>Issues demo access tokens and keeps the refresh tokens (by hash, in memory).</summary>
public sealed class DemoTokenService(DemoAuthKeys keys, TimeProvider clock)
{
    /// <summary>At most this many live refresh tokens; the oldest go first, so the demo can't fill the server's memory.</summary>
    private const int MaxRefreshTokens = 5000;

    private readonly ConcurrentDictionary<string, DateTimeOffset> _refresh = new();

    public string CreateAccessToken()
    {
        var now = clock.GetUtcNow();
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = DemoAuth.Issuer,
            Audience = DemoAuth.Audience,
            Subject = new ClaimsIdentity([
                new Claim(JwtRegisteredClaimNames.Sub, "demo"),
                new Claim(JwtRegisteredClaimNames.Email, DemoAuth.Email),
                new Claim(JwtRegisteredClaimNames.Name, DemoAuth.Name),
            ]),
            IssuedAt = now.UtcDateTime,
            NotBefore = now.UtcDateTime,
            Expires = now.Add(DemoAuth.AccessTokenLifetime).UtcDateTime,
            SigningCredentials = new SigningCredentials(keys.SigningKey, SecurityAlgorithms.HmacSha256),
        });
    }

    /// <summary>A new random refresh token. Only its hash is kept, so a memory dump can't be replayed.</summary>
    public (string Token, DateTimeOffset Expires) CreateRefreshToken()
    {
        var now = clock.GetUtcNow();
        foreach (var (hash, expires) in _refresh)
            if (expires <= now) _refresh.TryRemove(hash, out _);
        if (_refresh.Count >= MaxRefreshTokens)
            foreach (var old in _refresh.OrderBy(r => r.Value).Take(_refresh.Count - MaxRefreshTokens + 1))
                _refresh.TryRemove(old.Key, out _);

        var token = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));
        var expiresAt = now.Add(DemoAuth.RefreshTokenLifetime);
        _refresh[Hash(token)] = expiresAt;
        return (token, expiresAt);
    }

    /// <summary>
    /// Uses up a refresh token: true when it was live. It is removed either way, so each one works once (rotation);
    /// the caller hands out a new one.
    /// </summary>
    public bool Redeem(string? token) =>
        !string.IsNullOrEmpty(token) && _refresh.TryRemove(Hash(token), out var expires) && expires > clock.GetUtcNow();

    public void Revoke(string? token)
    {
        if (!string.IsNullOrEmpty(token)) _refresh.TryRemove(Hash(token), out _);
    }

    private static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
