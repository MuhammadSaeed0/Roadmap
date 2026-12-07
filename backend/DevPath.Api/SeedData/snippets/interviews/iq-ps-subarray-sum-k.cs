// 1) Every start, running sum: O(n^2)
static int CountBrute(int[] a, int k)
{
    int count = 0;
    for (int i = 0; i < a.Length; i++)
    {
        int sum = 0;
        for (int j = i; j < a.Length; j++) if ((sum += a[j]) == k) count++;
    }
    return count;
}

// 2) Prefix sums + dictionary: O(n), works with negatives
static int CountPrefix(int[] a, int k)
{
    var seen = new Dictionary<int, int> { [0] = 1 };
    int sum = 0, count = 0;
    foreach (var x in a)
    {
        sum += x;
        count += seen.GetValueOrDefault(sum - k);
        seen[sum] = seen.GetValueOrDefault(sum) + 1;
    }
    return count;
}

// 3) Sliding window: only when every number is positive
static int CountWindowPositive(int[] a, int k)
{
    int left = 0, sum = 0, count = 0;
    for (int right = 0; right < a.Length; right++)
    {
        sum += a[right];
        while (sum > k && left <= right) sum -= a[left++];
        if (sum == k) count++;
    }
    return count;
}
