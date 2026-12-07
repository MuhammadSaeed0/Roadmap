public static class Drills
{
    public static int LongestOnes(int[] bits, int k)
    {
        int left = 0, zeros = 0, best = 0;
        for (int right = 0; right < bits.Length; right++)
        {
            if (bits[right] == 0) zeros++;
            while (zeros > k)
            {
                if (bits[left] == 0) zeros--;
                left++;
            }
            best = Math.Max(best, right - left + 1);
        }
        return best;
    }
}
