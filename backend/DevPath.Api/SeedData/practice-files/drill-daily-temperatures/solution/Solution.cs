public static class Drills
{
    public static int[] DaysUntilWarmer(int[] temperatures)
    {
        var answer = new int[temperatures.Length];
        var waiting = new Stack<int>();
        for (int today = 0; today < temperatures.Length; today++)
        {
            while (waiting.Count > 0 && temperatures[today] > temperatures[waiting.Peek()])
            {
                int day = waiting.Pop();
                answer[day] = today - day;
            }
            waiting.Push(today);
        }
        return answer;
    }
}
