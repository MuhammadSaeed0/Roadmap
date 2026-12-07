public static class Drills
{
    public static int MaxWindowSum(int[] numbers, int k)
    {
        int sum = 0;
        for (int i = 0; i < k; i++) sum += numbers[i];
        int best = sum;
        for (int i = k; i < numbers.Length; i++)
        {
            sum += numbers[i] - numbers[i - k];
            best = Math.Max(best, sum);
        }
        return best;
    }
}
