// A pattern you will reuse in many interview problems: one pass with a hash map.
// Count the subarrays whose values add up to k (works with negative values too).
static int CountSubarrays(int[] numbers, int k)
{
    var seen = new Dictionary<long, int> { [0] = 1 };  // running sum -> how many times
    long sum = 0;
    int count = 0;
    foreach (var x in numbers)
    {
        sum += x;
        count += seen.GetValueOrDefault(sum - k);  // earlier sums that leave exactly k
        seen[sum] = seen.GetValueOrDefault(sum) + 1;
    }
    return count;
}

Console.WriteLine(CountSubarrays([1, 1, 1], 2));   // 2
Console.WriteLine(CountSubarrays([1, -1, 0], 0));  // 3
