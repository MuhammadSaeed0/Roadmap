public static class SafeFile
{
    public static void WriteAtomic(string path, string content, Action<string>? beforeMove = null)
    {
        var temp = path + ".tmp";
        try
        {
            File.WriteAllText(temp, content);
            beforeMove?.Invoke(temp);
            File.Move(temp, path, overwrite: true);
        }
        catch
        {
            if (File.Exists(temp)) File.Delete(temp);
            throw;
        }
    }

    public static int CountNonEmptyLines(string path) =>
        File.ReadLines(path).Count(line => !string.IsNullOrWhiteSpace(line));

    public static T Retry<T>(Func<T> action, int attempts)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(attempts, 1);
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                return action();
            }
            catch (IOException) when (attempt < attempts)
            {
                // In real code wait a little here, longer after each failure.
            }
        }
    }
}
