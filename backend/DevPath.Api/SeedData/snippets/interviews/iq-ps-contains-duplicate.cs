// 1) Every pair: O(n^2)
static bool HasDupBrute(int[] a)
{
    for (int i = 0; i < a.Length; i++)
        for (int j = i + 1; j < a.Length; j++)
            if (a[i] == a[j]) return true;
    return false;
}

// 2) Sort, then compare neighbours: O(n log n)
static bool HasDupSorted(int[] a)
{
    var copy = (int[])a.Clone();
    Array.Sort(copy);
    for (int i = 1; i < copy.Length; i++)
        if (copy[i] == copy[i - 1]) return true;
    return false;
}

// 3) HashSet: O(n), stops at the first duplicate
static bool HasDupSet(int[] a)
{
    var seen = new HashSet<int>();
    foreach (var x in a)
        if (!seen.Add(x)) return true;
    return false;
}

// 4) LINQ: readable, always scans everything
static bool HasDupLinq(int[] a) => a.Distinct().Count() != a.Length;
