public static class Drills
{
    public static int MinLength(int target, int[] numbers)
    {
        int left = 0, best = int.MaxValue;
        long sum = 0;
        for (int right = 0; right < numbers.Length; right++)
        {
            sum += numbers[right];
            while (sum >= target)
            {
                best = Math.Min(best, right - left + 1);
                sum -= numbers[left++];
            }
        }
        return best == int.MaxValue ? 0 : best;
    }
}
