// 1) HashSet: O(n) memory
static int FindDupSet(int[] a)
{
    var seen = new HashSet<int>();
    foreach (var x in a) if (!seen.Add(x)) return x;
    return -1;
}

// 2) Sort a copy
static int FindDupSort(int[] a)
{
    var c = a.OrderBy(x => x).ToArray();
    for (int i = 1; i < c.Length; i++) if (c[i] == c[i - 1]) return c[i];
    return -1;
}

// 3) Binary search on the value: O(n log n), O(1) memory
static int FindDupBinary(int[] a)
{
    int lo = 1, hi = a.Length - 1;
    while (lo < hi)
    {
        int mid = (lo + hi) / 2;
        int count = a.Count(x => x <= mid);
        if (count > mid) hi = mid; else lo = mid + 1;
    }
    return lo;
}

// 4) Floyd's cycle detection: O(n), O(1) memory
static int FindDupFloyd(int[] a)
{
    int slow = a[0], fast = a[0];
    do { slow = a[slow]; fast = a[a[fast]]; } while (slow != fast);
    slow = a[0];
    while (slow != fast) { slow = a[slow]; fast = a[fast]; }
    return slow;
}
