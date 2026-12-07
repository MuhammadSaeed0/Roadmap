// 1) Nested loops: O(n * m)
static int[] IntersectBrute(int[] a, int[] b)
{
    var result = new HashSet<int>();
    foreach (var x in a)
        foreach (var y in b)
            if (x == y) result.Add(x);
    return result.ToArray();
}

// 2) HashSet: O(n + m)
static int[] IntersectSet(int[] a, int[] b)
{
    var set = new HashSet<int>(a);
    var result = new List<int>();
    foreach (var y in b) if (set.Remove(y)) result.Add(y);
    return result.ToArray();
}

// 3) Sort both + two pointers
static int[] IntersectSorted(int[] a, int[] b)
{
    var x = a.OrderBy(v => v).ToArray();
    var y = b.OrderBy(v => v).ToArray();
    var result = new List<int>();
    int i = 0, j = 0;
    while (i < x.Length && j < y.Length)
    {
        if (x[i] < y[j]) i++;
        else if (x[i] > y[j]) j++;
        else
        {
            if (result.Count == 0 || result[^1] != x[i]) result.Add(x[i]);
            i++; j++;
        }
    }
    return result.ToArray();
}
