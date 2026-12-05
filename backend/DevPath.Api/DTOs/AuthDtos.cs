using System.ComponentModel.DataAnnotations;
using DevPath.Api.Models;

namespace DevPath.Api.DTOs;

// ---------- Accounts ----------
// Passwords are only ever accepted in request bodies and handed to ASP.NET Core Identity,
// which stores a salted PBKDF2 hash. They are never logged or returned.

/// <summary>
/// A sign-up. Name, email and password are checked by Services/SignUpRules.cs (every field at once, with a code per
/// field), not by attributes, so the form gets the same messages as its own checks. The phone number is optional.
/// </summary>
public record RegisterRequest(
    [MaxLength(200)] string? FullName,
    [MaxLength(300)] string? Email,
    [MaxLength(200)] string? Password,
    [MaxLength(30)] string? Phone = null,
    [MaxLength(40)] string? Source = null,
    [MaxLength(200)] string? ConfirmPassword = null);

public record LoginRequest(
    [Required, EmailAddress, MaxLength(254)] string? Email,
    [Required, MaxLength(128)] string? Password);

public record ForgotPasswordRequest([Required, EmailAddress, MaxLength(254)] string? Email);

/// <summary>The token alone identifies the account; Email is accepted for older links and ignored.</summary>
public record ResetPasswordRequest(
    [EmailAddress, MaxLength(254)] string? Email,
    [Required, MaxLength(200)] string? Token,
    [Required, MinLength(8), MaxLength(128)] string? NewPassword);

public record ChangePasswordRequest(
    [Required, MaxLength(128)] string? CurrentPassword,
    [Required, MinLength(8), MaxLength(128)] string? NewPassword);

public record VerifyEmailRequest([Required, MaxLength(200)] string? Token);

public record VerifyEmailResultDto(AccountStatus Status);

/// <summary>IsAdmin is only true for approved administrators; the admin area is still checked on the server.</summary>
/// TourSeen: the account has closed the welcome tour window, so it doesn't open on its own again (any device).
public record AccountDto(string Id, string Email, string FullName, DateTime CreatedAt, AccountStatus Status, bool EmailVerified,
    bool IsAdmin, bool IsOwner, string? StatusReason, bool TourSeen = false);
