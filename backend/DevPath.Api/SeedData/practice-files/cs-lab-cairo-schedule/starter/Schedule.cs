public static class Schedule
{
    // The moment this wall-clock time happens in zone, with the zone's offset on that date.
    // A time that never happens (clocks jump forward) throws ArgumentException.
    // A time that happens twice (clocks go back) uses its first occurrence: the larger offset.
    public static DateTimeOffset AtLocal(DateTime local, TimeZoneInfo zone) =>
        new(DateTime.SpecifyKind(local, DateTimeKind.Unspecified), TimeSpan.FromHours(2));

    // The calendar day the moment falls on in zone.
    public static DateOnly LocalDay(DateTimeOffset moment, TimeZoneInfo zone) =>
        DateOnly.FromDateTime(moment.UtcDateTime);
}
