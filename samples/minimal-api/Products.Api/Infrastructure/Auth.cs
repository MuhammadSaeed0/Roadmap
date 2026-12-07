using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.IdentityModel.Tokens;
using Products.Api.Models;

namespace Products.Api.Infrastructure;

public static class Auth
{
    private const string Issuer = "products-sample";

    /// <summary>JWT bearer authentication. The signing key comes from configuration (Jwt:Key), never from code.</summary>
    public static IServiceCollection AddSampleJwt(this IServiceCollection services, IConfiguration config)
    {
        var key = config["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(key) || key.Length < 32)
            throw new InvalidOperationException("Set Jwt:Key (32+ characters) in appsettings.Development.json, user secrets or an environment variable.");

        services.AddSingleton(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)));
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
        {
            options.MapInboundClaims = false;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = Issuer,
                ValidAudience = Issuer,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
                ClockSkew = TimeSpan.FromSeconds(30),
            };
        });
        services.AddAuthorization();
        return services;
    }

    /// <summary>
    /// POST /api/auth/token: signs a 30-minute token for any user name, so you can try the Authorize button.
    /// Development only: a real API checks a password or uses an identity provider.
    /// </summary>
    public static void MapDevTokenEndpoint(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/auth/token", CreateToken)
            .WithTags("Auth")
            .WithSummary("Gets a demo token (Development only)")
            .WithDescription("Copy accessToken, press Authorize and paste it. The sample adds the word Bearer for you.")
            .AddEndpointFilter<ValidationFilter<TokenRequest>>()
            .AllowAnonymous();
    }

    private static Results<Ok<TokenResponse>, ValidationProblem> CreateToken(TokenRequest request, SymmetricSecurityKey key)
    {
        var expires = DateTime.UtcNow.AddMinutes(30);
        var token = new JwtSecurityToken(Issuer, Issuer,
            [new Claim(JwtRegisteredClaimNames.Sub, request.UserName), new Claim(JwtRegisteredClaimNames.Name, request.UserName)],
            expires: expires,
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return TypedResults.Ok(new TokenResponse(new JwtSecurityTokenHandler().WriteToken(token), expires));
    }
}
