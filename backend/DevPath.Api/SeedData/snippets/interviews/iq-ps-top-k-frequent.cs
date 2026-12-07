// 1) Count, then sort the counts (LINQ)
static int[] TopKSort(int[] a, int k) =>
    a.GroupBy(x => x).OrderByDescending(g => g.Count()).Take(k).Select(g => g.Key).ToArray();

// 2) Min-heap of size k: O(m log k)
static int[] TopKHeap(int[] a, int k)
{
    var count = new Dictionary<int, int>();
    foreach (var x in a) count[x] = count.GetValueOrDefault(x) + 1;
    var heap = new PriorityQueue<int, int>();
    foreach (var (value, c) in count)
    {
        heap.Enqueue(value, c);
        if (heap.Count > k) heap.Dequeue();
    }
    var result = new List<int>();
    while (heap.Count > 0) result.Add(heap.Dequeue());
    result.Reverse();
    return result.ToArray();
}

// 3) Bucket sort by count: O(n)
static int[] TopKBuckets(int[] a, int k)
{
    var count = new Dictionary<int, int>();
    foreach (var x in a) count[x] = count.GetValueOrDefault(x) + 1;
    var buckets = new List<int>[a.Length + 1];
    foreach (var (value, c) in count) (buckets[c] ??= []).Add(value);
    var result = new List<int>();
    for (int c = a.Length; c > 0 && result.Count < k; c--)
        if (buckets[c] != null) result.AddRange(buckets[c].Take(k - result.Count));
    return result.ToArray();
}
