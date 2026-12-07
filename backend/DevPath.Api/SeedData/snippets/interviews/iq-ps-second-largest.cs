// 1) Sort: O(n log n)
static int? SecondSort(int[] a) =>
    a.Distinct().OrderByDescending(x => x).Skip(1).Cast<int?>().FirstOrDefault();

// 2) Two passes: O(n)
static int? SecondTwoPass(int[] a)
{
    if (a.Length == 0) return null;
    int max = a.Max();
    var smaller = a.Where(x => x < max).ToArray();
    return smaller.Length == 0 ? null : smaller.Max();
}

// 3) One pass, two variables
static int? SecondOnePass(int[] a)
{
    int? first = null, second = null;
    foreach (var x in a)
    {
        if (first == null || x > first) { second = first; first = x; }
        else if (x < first && (second == null || x > second)) second = x;
    }
    return second;
}
