public sealed record Job(string Id, string Payload);

public sealed class JobProcessor(Func<Job, bool> handler, int maxAttempts = 3)
{
    private readonly List<string> _outcomes = [];
    private readonly List<Job> _deadLetters = [];
    private readonly List<TimeSpan> _delays = [];

    public IReadOnlyList<string> Outcomes => _outcomes;
    public IReadOnlyList<Job> DeadLetters => _deadLetters;
    public IReadOnlyList<TimeSpan> Delays => _delays;

    public void Run(IEnumerable<Job> jobs)
    {
        // TODO:
        //  - skip a job whose id already finished ("skipped") without calling the handler
        //  - a handler that returns false or throws is a failure: try up to maxAttempts times
        //  - record a delay before each retry: 1s, 2s, 4s...
        //  - a job that fails every attempt is "dead" and goes to DeadLetters
        foreach (var job in jobs)
            _outcomes.Add($"{job.Id}:{(handler(job) ? "done" : "dead")}");
    }
}
