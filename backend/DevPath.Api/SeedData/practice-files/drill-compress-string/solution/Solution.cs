public static class Drills
{
    public static string Compress(string text)
    {
        var result = new System.Text.StringBuilder();
        int i = 0;
        while (i < text.Length)
        {
            int j = i;
            while (j < text.Length && text[j] == text[i]) j++;
            result.Append(text[i]);
            if (j - i > 1) result.Append(j - i);
            i = j;
        }
        return result.ToString();
    }
}
