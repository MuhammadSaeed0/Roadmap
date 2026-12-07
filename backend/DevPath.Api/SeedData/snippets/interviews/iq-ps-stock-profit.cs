// 1) Every pair: O(n^2)
static int MaxProfitBrute(int[] p)
{
    int best = 0;
    for (int i = 0; i < p.Length; i++)
        for (int j = i + 1; j < p.Length; j++)
            best = Math.Max(best, p[j] - p[i]);
    return best;
}

// 2) Lowest price so far: O(n)
static int MaxProfitMin(int[] p)
{
    int min = int.MaxValue, best = 0;
    foreach (var price in p)
    {
        min = Math.Min(min, price);
        best = Math.Max(best, price - min);
    }
    return best;
}

// 3) Kadane on the daily changes
static int MaxProfitKadane(int[] p)
{
    int current = 0, best = 0;
    for (int i = 1; i < p.Length; i++)
    {
        current = Math.Max(0, current + p[i] - p[i - 1]);
        best = Math.Max(best, current);
    }
    return best;
}
