using System.ComponentModel.DataAnnotations;

namespace Products.Api.Models;

/// <summary>A product as the API returns it.</summary>
public class ProductDto
{
    /// <summary>The product's id.</summary>
    /// <example>1</example>
    public int Id { get; init; }

    /// <summary>The name shown in the shop.</summary>
    /// <example>Mechanical keyboard</example>
    public string Name { get; init; } = "";

    /// <summary>Price in EGP.</summary>
    /// <example>1499.99</example>
    public decimal Price { get; init; }

    /// <summary>Units in stock.</summary>
    /// <example>12</example>
    public int Stock { get; init; }
}

/// <summary>The body of a create or update request.</summary>
public class SaveProductRequest
{
    /// <summary>Between 2 and 100 characters.</summary>
    /// <example>Mechanical keyboard</example>
    [Required, StringLength(100, MinimumLength = 2)]
    public string Name { get; init; } = "";

    /// <summary>Greater than zero.</summary>
    /// <example>1499.99</example>
    [Range(0.01, 1_000_000)]
    public decimal Price { get; init; }

    /// <summary>Zero or more.</summary>
    /// <example>12</example>
    [Range(0, int.MaxValue)]
    public int Stock { get; init; }
}

/// <summary>The body of POST /api/auth/token.</summary>
public class TokenRequest
{
    /// <summary>Any name: the sample signs a token for it.</summary>
    /// <example>sara</example>
    [Required, StringLength(50, MinimumLength = 2)]
    public string UserName { get; init; } = "";
}

/// <summary>A signed JWT to paste into Swagger's Authorize box.</summary>
public record TokenResponse(string AccessToken, DateTime ExpiresAt);
