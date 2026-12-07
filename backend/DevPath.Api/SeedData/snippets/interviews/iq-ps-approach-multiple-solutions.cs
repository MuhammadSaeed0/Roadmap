// The usual levers, shown on "does any pair sum to target?"

// Brute force: O(n^2)
static bool PairBrute(int[] a, int t) =>
    a.Where((x, i) => a.Skip(i + 1).Any(y => x + y == t)).Any();

// Lever: sort first -> two pointers, O(n log n)
static bool PairSorted(int[] a, int t)
{
    var s = a.OrderBy(x => x).ToArray();
    for (int l = 0, r = s.Length - 1; l < r;)
    {
        int sum = s[l] + s[r];
        if (sum == t) return true;
        if (sum < t) l++; else r--;
    }
    return false;
}

// Lever: add a HashSet -> trade memory for time, O(n)
static bool PairSet(int[] a, int t)
{
    var seen = new HashSet<int>();
    foreach (var x in a)
    {
        if (seen.Contains(t - x)) return true;
        seen.Add(x);
    }
    return false;
}
