public static class Json
{
    // Created once: options cache type metadata.
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };
}

string json = JsonSerializer.Serialize(order, Json.Options);
var copy = JsonSerializer.Deserialize<OrderDto>(json, Json.Options);

// Unknown shape: read only what you need.
using var doc = JsonDocument.Parse(body);
var kind = doc.RootElement.GetProperty("event").GetString();

// Source generation: metadata built at compile time.
[JsonSerializable(typeof(OrderDto))]
public partial class AppJsonContext : JsonSerializerContext;
