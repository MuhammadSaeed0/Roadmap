public static class Tests
{
    // A Cairo-like zone built here, so the checks don't depend on the computer's time zone data:
    // UTC+2; clocks go forward to +3 at 00:00 on the last Friday of April
    // and back at 23:00 on the last Thursday of October.
    private static readonly TimeZoneInfo Zone = TimeZoneInfo.CreateCustomTimeZone("Test/Cairo", TimeSpan.FromHours(2),
        "Cairo-like", "Standard", "Summer",
        [TimeZoneInfo.AdjustmentRule.CreateAdjustmentRule(new DateTime(2020, 1, 1), new DateTime(2099, 12, 31), TimeSpan.FromHours(1),
            TimeZoneInfo.TransitionTime.CreateFloatingDateRule(new DateTime(1, 1, 1, 0, 0, 0), 4, 5, DayOfWeek.Friday),
            TimeZoneInfo.TransitionTime.CreateFloatingDateRule(new DateTime(1, 1, 1, 23, 0, 0), 10, 5, DayOfWeek.Thursday))]);

    [Test("Winter uses +02:00")]
    public static void Winter()
    {
        var at = Schedule.AtLocal(new DateTime(2026, 1, 15, 10, 0, 0), Zone);
        Assert.Equal(TimeSpan.FromHours(2), at.Offset);
        Assert.Equal(new DateTime(2026, 1, 15, 8, 0, 0), at.UtcDateTime);
    }

    [Test("Summer time uses +03:00")]
    public static void Summer()
    {
        var at = Schedule.AtLocal(new DateTime(2026, 7, 15, 10, 0, 0), Zone);
        Assert.Equal(TimeSpan.FromHours(3), at.Offset);
        Assert.Equal(new DateTime(2026, 7, 15, 7, 0, 0), at.UtcDateTime);
    }

    [Test("A time skipped by the clock change is rejected")]
    public static void Skipped()
    {
        Assert.Throws<ArgumentException>(() => Schedule.AtLocal(new DateTime(2026, 4, 24, 0, 30, 0), Zone));
        Assert.Equal(TimeSpan.FromHours(3), Schedule.AtLocal(new DateTime(2026, 4, 24, 1, 30, 0), Zone).Offset);
    }

    [Test("A repeated time uses its first occurrence")]
    public static void Repeated()
    {
        Assert.Equal(TimeSpan.FromHours(3), Schedule.AtLocal(new DateTime(2026, 10, 29, 22, 30, 0), Zone).Offset);
        Assert.Equal(TimeSpan.FromHours(2), Schedule.AtLocal(new DateTime(2026, 10, 29, 23, 30, 0), Zone).Offset);
    }

    [Test("The local day can differ from the UTC day")]
    public static void Days()
    {
        Assert.Equal(new DateOnly(2026, 8, 1), Schedule.LocalDay(new DateTimeOffset(2026, 7, 31, 22, 30, 0, TimeSpan.Zero), Zone));
        Assert.Equal(new DateOnly(2026, 1, 31), Schedule.LocalDay(new DateTimeOffset(2026, 1, 31, 21, 30, 0, TimeSpan.Zero), Zone));
        Assert.Equal(new DateOnly(2026, 2, 1), Schedule.LocalDay(new DateTimeOffset(2026, 1, 31, 22, 30, 0, TimeSpan.Zero), Zone));
    }
}
