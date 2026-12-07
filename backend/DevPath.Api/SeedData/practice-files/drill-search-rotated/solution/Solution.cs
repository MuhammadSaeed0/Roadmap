public static class Drills
{
    public static int SearchRotated(int[] numbers, int target)
    {
        int left = 0, right = numbers.Length - 1;
        while (left <= right)
        {
            int mid = left + (right - left) / 2;
            if (numbers[mid] == target) return mid;
            if (numbers[left] <= numbers[mid])
            {
                if (target >= numbers[left] && target < numbers[mid]) right = mid - 1;
                else left = mid + 1;
            }
            else
            {
                if (target > numbers[mid] && target <= numbers[right]) left = mid + 1;
                else right = mid - 1;
            }
        }
        return -1;
    }
}
