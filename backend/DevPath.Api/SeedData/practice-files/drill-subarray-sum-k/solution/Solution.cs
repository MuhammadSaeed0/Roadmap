public static class Drills
{
    public static int CountSubarrays(int[] numbers, int k)
    {
        var seen = new Dictionary<long, int> { [0] = 1 };
        long sum = 0;
        int count = 0;
        foreach (var x in numbers)
        {
            sum += x;
            count += seen.GetValueOrDefault(sum - k);
            seen[sum] = seen.GetValueOrDefault(sum) + 1;
        }
        return count;
    }
}
