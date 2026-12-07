public static class Drills
{
    public static int MaxArea(int[] heights)
    {
        int left = 0, right = heights.Length - 1, best = 0;
        while (left < right)
        {
            int area = (right - left) * Math.Min(heights[left], heights[right]);
            best = Math.Max(best, area);
            if (heights[left] < heights[right]) left++;
            else right--;
        }
        return best;
    }
}
