namespace DevPath.Api.Services;

/// <summary>
/// The phone number asked for at sign-up, stored in the international form (+ and up to 15 digits, E.164), so the
/// same number is always written the same way. Accepted as typed on a phone: spaces, dashes, dots and brackets are
/// ignored, Arabic-Indic digits count, "00" works like "+", and an Egyptian mobile written the local way
/// (01x xxxx xxxx, or +20 01x …) gets +20. The front end checks the same rules (features/auth/auth-ui.ts).
/// </summary>
public static class PhoneNumbers
{
    public const int MaxInputLength = 30;

    /// <summary>The number as +digits, or null when it isn't a phone number with its country code.</summary>
    public static string? Normalize(string? input)
    {
        if (string.IsNullOrWhiteSpace(input) || input.Length > MaxInputLength) return null;
        var digits = new System.Text.StringBuilder();
        var plus = false;
        foreach (var raw in input.Trim())
        {
            var c = raw switch
            {
                >= '٠' and <= '٩' => (char)('0' + (raw - '٠')),   // Arabic-Indic
                >= '۰' and <= '۹' => (char)('0' + (raw - '۰')),   // Eastern Arabic-Indic (Persian, Urdu)
                _ => raw,
            };
            if (char.IsAsciiDigit(c)) digits.Append(c);
            else if (c == '+' && digits.Length == 0 && !plus) plus = true;
            else if (c is ' ' or '-' or '.' or '(' or ')' or ' ' or '‎' or '‏') continue;
            else return null;
        }

        var number = digits.ToString();
        if (!plus && number.StartsWith("00")) { number = number[2..]; plus = true; }
        if (!plus)
        {
            // An Egyptian mobile written the local way.
            if (number.Length == 11 && number.StartsWith("01")) number = "20" + number[1..];
            else return null;
        }
        // "+20 010…": the local 0 kept after the country code.
        if (number.Length == 13 && number.StartsWith("2001")) number = "20" + number[3..];

        if (number.Length is < 8 or > 15 || number[0] == '0') return null;
        // Egyptian mobiles have 10 digits after +20 (1x xxxx xxxx).
        if (number.StartsWith("201") && number.Length != 12) return null;
        return "+" + number;
    }
}
