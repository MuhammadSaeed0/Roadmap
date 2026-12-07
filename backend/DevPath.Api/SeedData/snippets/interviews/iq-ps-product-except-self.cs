// 1) Nested loops: O(n^2)
static long[] ProductBrute(int[] a)
{
    var r = new long[a.Length];
    for (int i = 0; i < a.Length; i++)
    {
        long p = 1;
        for (int j = 0; j < a.Length; j++) if (j != i) p *= a[j];
        r[i] = p;
    }
    return r;
}

// 2) Division, handling zeros
static long[] ProductDivide(int[] a)
{
    int zeros = a.Count(x => x == 0);
    long nonZero = a.Where(x => x != 0).Aggregate(1L, (p, x) => p * x);
    return a.Select(x => zeros > 1 ? 0 : zeros == 1 ? (x == 0 ? nonZero : 0) : nonZero / x).ToArray();
}

// 3) Prefix and suffix products: O(n), no division
static long[] ProductPrefixSuffix(int[] a)
{
    var r = new long[a.Length];
    long left = 1;
    for (int i = 0; i < a.Length; i++) { r[i] = left; left *= a[i]; }
    long right = 1;
    for (int i = a.Length - 1; i >= 0; i--) { r[i] *= right; right *= a[i]; }
    return r;
}
