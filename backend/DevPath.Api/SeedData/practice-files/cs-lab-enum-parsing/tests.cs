public static class Tests
{
    [Test("Parses member names in any case, with spaces around")]
    public static void Names()
    {
        Assert.True(EnumTools.TryParseStatus(" shipped ", out var a), "\" shipped \" is a member");
        Assert.Equal(OrderStatus.Shipped, a);
        Assert.True(EnumTools.TryParseStatus("PAID", out var b), "\"PAID\" is a member");
        Assert.Equal(OrderStatus.Paid, b);
    }

    [Test("Rejects numbers, even ones that match a member")]
    public static void Numbers()
    {
        Assert.False(EnumTools.TryParseStatus("2", out _), "\"2\" must be rejected");
        Assert.False(EnumTools.TryParseStatus("42", out _), "\"42\" must be rejected");
        Assert.False(EnumTools.TryParseStatus("-1", out _), "\"-1\" must be rejected");
    }

    [Test("Rejects unknown names, empty text, null and combinations")]
    public static void Unknown()
    {
        Assert.False(EnumTools.TryParseStatus("Lost", out _), "\"Lost\" is not a member");
        Assert.False(EnumTools.TryParseStatus("", out _), "empty text");
        Assert.False(EnumTools.TryParseStatus(null, out _), "null");
        Assert.False(EnumTools.TryParseStatus("Paid, Shipped", out var s), "\"Paid, Shipped\" is two names");
        Assert.Equal(OrderStatus.Pending, s);
    }

    [Test("Grant and Revoke change only the given permissions")]
    public static void GrantRevoke()
    {
        var rw = Permission.Read | Permission.Write;
        Assert.Equal(Permission.Read | Permission.Write | Permission.Admin, EnumTools.Grant(rw, Permission.Admin));
        Assert.Equal(Permission.Read, EnumTools.Revoke(rw, Permission.Write));
        Assert.Equal(rw, EnumTools.Revoke(rw, Permission.Delete), "revoking a missing permission changes nothing");
    }

    [Test("HasAll needs every required permission")]
    public static void Requires()
    {
        Assert.False(EnumTools.HasAll(Permission.Read | Permission.Write, Permission.Read | Permission.Delete), "Delete is missing");
        Assert.True(EnumTools.HasAll(Permission.Read | Permission.Write | Permission.Delete, Permission.Read | Permission.Delete), "both present");
        Assert.True(EnumTools.HasAll(Permission.Read, Permission.None), "nothing required");
    }

    [Test("Describe lists the single permissions")]
    public static void Describes()
    {
        Assert.Equal("none", EnumTools.Describe(Permission.None));
        Assert.Equal("read+delete", EnumTools.Describe(Permission.Delete | Permission.Read));
        Assert.Equal("read+write+delete+admin", EnumTools.Describe((Permission)15));
    }
}
