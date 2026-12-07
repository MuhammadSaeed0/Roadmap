public static class Drills
{
    public static int[] SortedSquares(int[] numbers)
    {
        var result = new int[numbers.Length];
        int left = 0, right = numbers.Length - 1;
        for (int write = numbers.Length - 1; write >= 0; write--)
        {
            if (Math.Abs(numbers[left]) > Math.Abs(numbers[right]))
            {
                result[write] = numbers[left] * numbers[left];
                left++;
            }
            else
            {
                result[write] = numbers[right] * numbers[right];
                right--;
            }
        }
        return result;
    }
}
