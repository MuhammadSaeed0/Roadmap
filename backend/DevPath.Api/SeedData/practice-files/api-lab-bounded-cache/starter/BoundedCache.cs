public sealed class BoundedCache<TKey, TValue>(int capacity, TimeSpan ttl, Func<DateTime> clock) where TKey : notnull
{
    // TODO: this cache never expires and never stops growing.
    //  - an entry older than ttl (use clock(), not DateTime.Now) is built again
    //  - when adding beyond capacity, remove the least recently used entry
    //  - Remove(key) invalidates one entry
    //  - count Hits and Misses
    private readonly Dictionary<TKey, TValue> _items = [];

    public int Count => _items.Count;
    public int Hits { get; private set; }
    public int Misses { get; private set; }

    public TValue GetOrCreate(TKey key, Func<TKey, TValue> factory)
    {
        if (_items.TryGetValue(key, out var value)) { Hits++; return value; }
        Misses++;
        return _items[key] = factory(key);
    }

    public void Remove(TKey key) { }
}
