public static class Tests
{
    private static DateTime _now;
    private static int _calls;

    private static BoundedCache<string, string> Cache(int capacity = 3, int ttlMinutes = 5)
    {
        _now = new DateTime(2026, 1, 1, 9, 0, 0);
        _calls = 0;
        return new BoundedCache<string, string>(capacity, TimeSpan.FromMinutes(ttlMinutes), () => _now);
    }

    private static string Build(string key) { _calls++; return $"{key}#{_calls}"; }

    [Test("A second read of a fresh key is a hit and does not call the factory")]
    public static void Hit()
    {
        var c = Cache();
        Assert.Equal("a#1", c.GetOrCreate("a", Build));
        Assert.Equal("a#1", c.GetOrCreate("a", Build));
        Assert.Equal(1, _calls);
        Assert.Equal(1, c.Hits);
        Assert.Equal(1, c.Misses);
    }

    [Test("An entry older than the ttl is built again (the clock decides, not DateTime.Now)")]
    public static void Expiry()
    {
        var c = Cache(ttlMinutes: 5);
        c.GetOrCreate("a", Build);
        _now = _now.AddMinutes(4).AddSeconds(59);
        Assert.Equal("a#1", c.GetOrCreate("a", Build));
        _now = _now.AddSeconds(1);
        Assert.Equal("a#2", c.GetOrCreate("a", Build));
    }

    [Test("The cache never holds more than its capacity")]
    public static void Bounded()
    {
        var c = Cache(capacity: 3);
        for (var i = 0; i < 100; i++) c.GetOrCreate($"search:{i}", Build);
        Assert.Equal(3, c.Count);
    }

    [Test("The least recently used entry is the one evicted")]
    public static void Lru()
    {
        var c = Cache(capacity: 2);
        c.GetOrCreate("a", Build);
        c.GetOrCreate("b", Build);
        c.GetOrCreate("a", Build);           // a is now more recent than b
        c.GetOrCreate("c", Build);           // evicts b
        Assert.Equal("a#1", c.GetOrCreate("a", Build));
        Assert.Equal("b#4", c.GetOrCreate("b", Build));
    }

    [Test("Remove invalidates a key so the next read is fresh")]
    public static void Invalidate()
    {
        var c = Cache();
        c.GetOrCreate("report", Build);
        c.Remove("report");
        Assert.Equal("report#2", c.GetOrCreate("report", Build));
        c.Remove("missing"); // removing an unknown key is fine
    }
}
