using DevPath.Api.Services;

namespace DevPath.Api.Tests;

/// <summary>The phone number from the sign-up form, as typed on a phone, becomes one international form (Services/PhoneNumbers.cs).</summary>
public class PhoneNumberTests
{
    [Theory]
    [InlineData("+20 10 1234 5678", "+201012345678")]
    [InlineData("01012345678", "+201012345678")]
    [InlineData("010-1234-5678", "+201012345678")]
    [InlineData("٠١٠١٢٣٤٥٦٧٨", "+201012345678")]
    [InlineData("+20 01012345678", "+201012345678")]
    [InlineData("00201012345678", "+201012345678")]
    [InlineData("+966 50 123 4567", "+966501234567")]
    [InlineData("+44 (20) 7946 0958", "+442079460958")]
    [InlineData("+20 2 2345 6789", "+20223456789")]
    public void Accepts_a_number_with_its_country_code(string typed, string stored) =>
        Assert.Equal(stored, PhoneNumbers.Normalize(typed));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("12345")]
    [InlineData("0501234567")]          // a local number from another country: the country code is unknown
    [InlineData("+20 10 1234 567")]     // an Egyptian mobile one digit short
    [InlineData("+1234567890123456")]   // more than 15 digits
    [InlineData("+20 10 abcd 5678")]
    [InlineData("1+2012345678")]
    public void Rejects_anything_else(string? typed) => Assert.Null(PhoneNumbers.Normalize(typed));
}
