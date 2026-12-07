public sealed class BoundedCache<TKey, TValue>(int capacity, TimeSpan ttl, Func<DateTime> clock) where TKey : notnull
{
    private sealed record Entry(TValue Value, DateTime ExpiresAt);

    private readonly Dictionary<TKey, LinkedListNode<(TKey Key, Entry Entry)>> _map = [];
    private readonly LinkedList<(TKey Key, Entry Entry)> _recent = []; // most recently used first

    public int Count => _map.Count;
    public int Hits { get; private set; }
    public int Misses { get; private set; }

    public TValue GetOrCreate(TKey key, Func<TKey, TValue> factory)
    {
        var now = clock();
        if (_map.TryGetValue(key, out var node))
        {
            if (now < node.Value.Entry.ExpiresAt)
            {
                Hits++;
                _recent.Remove(node);
                _recent.AddFirst(node); // touched: now the most recently used
                return node.Value.Entry.Value;
            }
            Remove(key); // expired: build it again
        }

        Misses++;
        var value = factory(key);
        if (_map.Count >= capacity)
        {
            var oldest = _recent.Last!; // least recently used
            _recent.RemoveLast();
            _map.Remove(oldest.Value.Key);
        }
        _map[key] = _recent.AddFirst((key, new Entry(value, now + ttl)));
        return value;
    }

    public void Remove(TKey key)
    {
        if (_map.Remove(key, out var node)) _recent.Remove(node);
    }
}
