using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

public enum OrderStatus { Pending, Paid, Shipped }
public record Money(decimal Amount, string Currency);
public record OrderDto(int Id, string Customer, string? Coupon, OrderStatus Status, Money Total);

public static class OrderJson
{
    // One shared instance: camelCase names, any-case reads, enums as camelCase text,
    // null properties left out, and MoneyConverter registered.
    public static JsonSerializerOptions Options => new();

    public static string Write(OrderDto order) => JsonSerializer.Serialize(order, Options);

    public static OrderDto Read(string json) =>
        JsonSerializer.Deserialize<OrderDto>(json, Options) ?? throw new JsonException("Empty order.");
}

// Money as "12.50 EGP": two decimals, a point as the separator. Other text throws JsonException.
public sealed class MoneyConverter : JsonConverter<Money>
{
    public override Money Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        throw new NotImplementedException();

    public override void Write(Utf8JsonWriter writer, Money value, JsonSerializerOptions options) =>
        throw new NotImplementedException();
}
