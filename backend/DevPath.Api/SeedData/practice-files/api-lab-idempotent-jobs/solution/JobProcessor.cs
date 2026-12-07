public sealed record Job(string Id, string Payload);

public sealed class JobProcessor(Func<Job, bool> handler, int maxAttempts = 3)
{
    private readonly HashSet<string> _done = [];
    private readonly List<string> _outcomes = [];
    private readonly List<Job> _deadLetters = [];
    private readonly List<TimeSpan> _delays = [];

    public IReadOnlyList<string> Outcomes => _outcomes;
    public IReadOnlyList<Job> DeadLetters => _deadLetters;
    public IReadOnlyList<TimeSpan> Delays => _delays;

    public void Run(IEnumerable<Job> jobs)
    {
        foreach (var job in jobs) _outcomes.Add($"{job.Id}:{Process(job)}");
    }

    private string Process(Job job)
    {
        // Idempotent: a job that already finished changes nothing when it runs again.
        if (_done.Contains(job.Id)) return "skipped";

        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            bool ok;
            try { ok = handler(job); }
            catch (Exception) { ok = false; } // one bad job must not stop the loop

            if (ok)
            {
                _done.Add(job.Id);
                return "done";
            }
            if (attempt < maxAttempts)
                _delays.Add(TimeSpan.FromSeconds(Math.Pow(2, attempt - 1))); // 1s, 2s, 4s...
        }

        _deadLetters.Add(job);
        return "dead";
    }
}
