// Atomic write: the file is either the old version or the new one, never half written.
public static void WriteAtomic(string path, string content)
{
    var temp = path + ".tmp";
    File.WriteAllText(temp, content);
    File.Move(temp, path, overwrite: true);
}

// Stream a large file line by line with flat memory.
var total = 0m;
foreach (var line in File.ReadLines(Path.Combine(root, "orders.csv")).Skip(1))
    total += decimal.Parse(line.Split(',')[1], CultureInfo.InvariantCulture);

await using var writer = new StreamWriter(Path.Combine(root, "report.txt"));
await writer.WriteLineAsync($"Total: {total}");
