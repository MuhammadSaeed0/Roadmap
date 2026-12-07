using System.Text.Json;

public static class Tests
{
    private static readonly OrderDto Sample = new(7, "Sara", null, OrderStatus.Paid, new Money(12.5m, "EGP"));

    [Test("Writes camelCase, enum text, no nulls and money as text")]
    public static void Writes() =>
        Assert.Equal("""{"id":7,"customer":"Sara","status":"paid","total":"12.50 EGP"}""", OrderJson.Write(Sample));

    [Test("Keeps a coupon when there is one")]
    public static void Coupon() =>
        Assert.True(OrderJson.Write(Sample with { Coupon = "EID10" }).Contains("\"coupon\":\"EID10\""), "the coupon is written");

    [Test("Reads names in any letter case")]
    public static void AnyCase() =>
        Assert.Equal(new OrderDto(3, "Omar", null, OrderStatus.Shipped, new Money(99.9m, "USD")),
            OrderJson.Read("""{"ID":3,"CUSTOMER":"Omar","status":"shipped","total":"99.90 USD"}"""));

    [Test("Round-trips an order")]
    public static void RoundTrip()
    {
        var order = new OrderDto(42, "Mona", "WELCOME", OrderStatus.Pending, new Money(1250m, "EGP"));
        Assert.Equal(order, OrderJson.Read(OrderJson.Write(order)));
    }

    [Test("Rejects money in another shape")]
    public static void BadMoney()
    {
        Assert.Throws<JsonException>(() => OrderJson.Read("""{"id":1,"customer":"A","status":"paid","total":"abc"}"""));
        Assert.Throws<JsonException>(() => OrderJson.Read("""{"id":1,"customer":"A","status":"paid","total":"12.50"}"""));
    }

    [Test("Shares one options instance")]
    public static void Shared() =>
        Assert.True(ReferenceEquals(OrderJson.Options, OrderJson.Options), "Options must not build a new instance on each call");
}
