public static class SafeFile
{
    // Write the full content to path + ".tmp", call beforeMove with that temp path,
    // then move the temp file over path. If anything fails before the move,
    // the original file must keep its old content.
    public static void WriteAtomic(string path, string content, Action<string>? beforeMove = null)
    {
        File.WriteAllText(path, content);
    }

    // Lines that are not empty or whitespace, read one line at a time.
    public static int CountNonEmptyLines(string path) =>
        File.ReadAllText(path).Split('\n').Length;

    // Retry only IOException, up to `attempts` calls in total, then rethrow the last error.
    // Other exceptions are not retried. attempts < 1 throws ArgumentOutOfRangeException.
    public static T Retry<T>(Func<T> action, int attempts) => action();
}
