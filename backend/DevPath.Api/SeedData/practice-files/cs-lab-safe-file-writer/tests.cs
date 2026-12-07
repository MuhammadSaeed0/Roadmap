public static class Tests
{
    private static string NewFolder()
    {
        var folder = Path.Combine(Path.GetTempPath(), "devpath-lab-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(folder);
        return folder;
    }

    [Test("Replaces the content and leaves no temp file")]
    public static void Writes()
    {
        var path = Path.Combine(NewFolder(), "settings.json");
        File.WriteAllText(path, "old");
        SafeFile.WriteAtomic(path, "new");
        Assert.Equal("new", File.ReadAllText(path));
        Assert.False(File.Exists(path + ".tmp"), "the temp file is moved, not left behind");
    }

    [Test("Writes the temp file first and keeps the original until the move")]
    public static void TempFirst()
    {
        var path = Path.Combine(NewFolder(), "settings.json");
        File.WriteAllText(path, "old");
        string? seen = null;
        SafeFile.WriteAtomic(path, "new", temp =>
        {
            seen = temp;
            Assert.Equal("new", File.ReadAllText(temp), "the temp file holds the new content");
            Assert.Equal("old", File.ReadAllText(path), "the original is untouched before the move");
        });
        Assert.Equal(path + ".tmp", seen, "beforeMove gets the temp path");
    }

    [Test("A crash before the move keeps the old content")]
    public static void Crash()
    {
        var path = Path.Combine(NewFolder(), "settings.json");
        File.WriteAllText(path, "old");
        Assert.Throws<InvalidOperationException>(() => SafeFile.WriteAtomic(path, "new", _ => throw new InvalidOperationException("crash")));
        Assert.Equal("old", File.ReadAllText(path));
    }

    [Test("Counts only lines that are not blank")]
    public static void Counts()
    {
        var path = Path.Combine(NewFolder(), "data.txt");
        File.WriteAllText(path, "a\n\n  \nb\n");
        Assert.Equal(2, SafeFile.CountNonEmptyLines(path));
        File.WriteAllText(path, "");
        Assert.Equal(0, SafeFile.CountNonEmptyLines(path));
    }

    [Test("Retries IOException and succeeds")]
    public static void Retries()
    {
        var calls = 0;
        var result = SafeFile.Retry(() => { calls++; if (calls < 3) throw new IOException("locked"); return "saved"; }, 5);
        Assert.Equal("saved", result);
        Assert.Equal(3, calls);
    }

    [Test("Gives up after the allowed attempts")]
    public static void GivesUp()
    {
        var calls = 0;
        Assert.Throws<IOException>(() => SafeFile.Retry<int>(() => { calls++; throw new IOException("locked"); }, 2));
        Assert.Equal(2, calls);
    }

    [Test("Does not retry other errors, and needs at least one attempt")]
    public static void OtherErrors()
    {
        var calls = 0;
        Assert.Throws<InvalidOperationException>(() => SafeFile.Retry<int>(() => { calls++; throw new InvalidOperationException("bug"); }, 5));
        Assert.Equal(1, calls);
        Assert.Throws<ArgumentOutOfRangeException>(() => SafeFile.Retry(() => 1, 0));
    }
}
