using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

public enum OrderStatus { Pending, Paid, Shipped }
public record Money(decimal Amount, string Currency);
public record OrderDto(int Id, string Customer, string? Coupon, OrderStatus Status, Money Total);

public static class OrderJson
{
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase), new MoneyConverter() },
    };

    public static string Write(OrderDto order) => JsonSerializer.Serialize(order, Options);

    public static OrderDto Read(string json) =>
        JsonSerializer.Deserialize<OrderDto>(json, Options) ?? throw new JsonException("Empty order.");
}

public sealed class MoneyConverter : JsonConverter<Money>
{
    public override Money Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        var parts = (reader.TokenType == JsonTokenType.String ? reader.GetString() : null)?.Split(' ');
        if (parts is not [var amount, var currency] || currency.Length == 0
            || !decimal.TryParse(amount, NumberStyles.Number, CultureInfo.InvariantCulture, out var value))
            throw new JsonException("Money must look like \"12.50 EGP\".");
        return new Money(value, currency);
    }

    public override void Write(Utf8JsonWriter writer, Money value, JsonSerializerOptions options) =>
        writer.WriteStringValue($"{value.Amount.ToString("F2", CultureInfo.InvariantCulture)} {value.Currency}");
}
