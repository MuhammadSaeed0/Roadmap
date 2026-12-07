var now = new DateTime(2026, 1, 1, 9, 0, 0);
var queries = 0;
var cache = new BoundedCache<string, string>(capacity: 2, ttl: TimeSpan.FromMinutes(5), clock: () => now);

string Report(string key) { queries++; return $"report for {key} built at {now:HH:mm}"; }

Console.WriteLine(cache.GetOrCreate("low-stock:10", Report));
Console.WriteLine(cache.GetOrCreate("low-stock:10", Report)); // a hit
now = now.AddMinutes(6);
Console.WriteLine(cache.GetOrCreate("low-stock:10", Report)); // expired: built again
cache.GetOrCreate("low-stock:20", Report);
cache.GetOrCreate("low-stock:30", Report); // capacity 2: the oldest goes

Console.WriteLine($"entries: {cache.Count}, queries: {queries}, hits: {cache.Hits}, misses: {cache.Misses}");
