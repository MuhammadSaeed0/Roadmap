static IEnumerable<string> Words(string text) =>
    Regex.Split(text.ToLowerInvariant(), @"\W+").Where(w => w.Length > 0);

// 1) Dictionary counter
static List<string> Top3Dictionary(string text)
{
    var count = new Dictionary<string, int>();
    foreach (var w in Words(text)) count[w] = count.GetValueOrDefault(w) + 1;
    return count.OrderByDescending(p => p.Value).Take(3).Select(p => p.Key).ToList();
}

// 2) LINQ GroupBy
static List<string> Top3Linq(string text) =>
    Words(text).GroupBy(w => w).OrderByDescending(g => g.Count()).Take(3).Select(g => g.Key).ToList();

// 3) CountBy (.NET 9) + a heap of size 3
static List<string> Top3Heap(string text)
{
    var heap = new PriorityQueue<string, int>();
    foreach (var (word, n) in Words(text).CountBy(w => w))
    {
        heap.Enqueue(word, n);
        if (heap.Count > 3) heap.Dequeue();
    }
    var result = new List<string>();
    while (heap.Count > 0) result.Insert(0, heap.Dequeue());
    return result;
}
