using System.Text.RegularExpressions;

namespace DevPath.Api.Services;

/// <summary>
/// The sign-up form's rules, checked on the server too. The sign-up page (frontend features/auth/sign-up.page.ts and
/// auth-ui.ts) checks the same rules as the visitor types, and shows the same message for a code the server returns,
/// under the same field. Every broken rule is reported at once, one code per field.
/// </summary>
public static partial class SignUpRules
{
    public const int NameMinLength = 3;
    public const int NameMaxLength = 100;
    public const int PasswordMinLength = 8;
    public const int PasswordMaxLength = 128;

    /// <summary>The broken rules, field name (as the form names it) to code; empty when the request is fine.</summary>
    public static Dictionary<string, string> Check(string? fullName, string? email, string? password, string? confirmPassword, string? phone)
    {
        var errors = new Dictionary<string, string>();

        var name = fullName?.Trim() ?? "";
        if (name.Length == 0) errors["fullName"] = "required";
        else if (name.Length < NameMinLength) errors["fullName"] = "too_short";
        else if (name.Length > NameMaxLength) errors["fullName"] = "too_long";

        var address = email?.Trim() ?? "";
        if (address.Length == 0) errors["email"] = "required";
        else if (address.Length > 254 || !EmailShape().IsMatch(address)) errors["email"] = "invalid";

        if (string.IsNullOrEmpty(password)) errors["password"] = "required";
        else if (!StrongPassword(password)) errors["password"] = "weak";

        // Older clients don't send the confirmation; when it is sent, it must match.
        if (confirmPassword is not null && !string.IsNullOrEmpty(password) && confirmPassword != password)
            errors["confirmPassword"] = confirmPassword.Length == 0 ? "required" : "mismatch";

        // The phone number is optional; one that is given must be a real number (Services/PhoneNumbers.cs).
        if (!string.IsNullOrWhiteSpace(phone) && PhoneNumbers.Normalize(phone) is null) errors["phone"] = "invalid";

        return errors;
    }

    /// <summary>At least 8 characters (at most 128) with a letter and a digit, like the form's passwordStrength.</summary>
    public static bool StrongPassword(string password) =>
        password.Length is >= PasswordMinLength and <= PasswordMaxLength && password.Any(char.IsLetter) && password.Any(char.IsDigit);

    /// <summary>The same shape as the form's email check: something@something.something, no spaces.</summary>
    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    private static partial Regex EmailShape();
}
