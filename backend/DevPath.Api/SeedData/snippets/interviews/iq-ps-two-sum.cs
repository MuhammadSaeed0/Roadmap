// 1) Brute force: O(n^2)
static (int, int)? TwoSumBrute(int[] a, int target)
{
    for (int i = 0; i < a.Length; i++)
        for (int j = i + 1; j < a.Length; j++)
            if (a[i] + a[j] == target) return (i, j);
    return null;
}

// 2) Sort + two pointers: O(n log n)
static (int, int)? TwoSumSorted(int[] a, int target)
{
    var items = a.Select((v, i) => (v, i)).OrderBy(x => x.v).ToArray();
    int l = 0, r = items.Length - 1;
    while (l < r)
    {
        int sum = items[l].v + items[r].v;
        if (sum == target) return (items[l].i, items[r].i);
        if (sum < target) l++; else r--;
    }
    return null;
}

// 3) Hash map: O(n)
static (int, int)? TwoSumHash(int[] a, int target)
{
    var seen = new Dictionary<int, int>();
    for (int i = 0; i < a.Length; i++)
    {
        if (seen.TryGetValue(target - a[i], out int j)) return (j, i);
        seen[a[i]] = i;
    }
    return null;
}
