var calls = new Dictionary<string, int>();
var processor = new JobProcessor(job =>
{
    calls[job.Id] = calls.GetValueOrDefault(job.Id) + 1;
    if (job.Payload == "flaky" && calls[job.Id] == 1) throw new TimeoutException("mail server timed out");
    return job.Payload != "broken";
});

processor.Run([
    new Job("email-1", "ok"),
    new Job("email-1", "ok"),      // the same job delivered twice
    new Job("email-2", "flaky"),   // fails once, then works
    new Job("email-3", "broken"),  // never works
]);

Console.WriteLine(string.Join(Environment.NewLine, processor.Outcomes));
Console.WriteLine($"handler calls: {string.Join(", ", calls.Select(c => $"{c.Key}={c.Value}"))}");
Console.WriteLine($"delays: {string.Join(", ", processor.Delays.Select(d => $"{d.TotalSeconds}s"))}");
Console.WriteLine($"dead letters: {string.Join(", ", processor.DeadLetters.Select(j => j.Id))}");
