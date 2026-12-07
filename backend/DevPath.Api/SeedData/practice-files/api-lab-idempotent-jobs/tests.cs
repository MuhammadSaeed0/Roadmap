public static class Tests
{
    [Test("A job that succeeds is done after one call")]
    public static void Done()
    {
        var calls = 0;
        var p = new JobProcessor(_ => { calls++; return true; });
        p.Run([new Job("a", "x")]);
        Assert.SequenceEqual(new[] { "a:done" }, p.Outcomes);
        Assert.Equal(1, calls);
    }

    [Test("The same job id runs once; the duplicate is skipped without calling the handler")]
    public static void Idempotent()
    {
        var calls = 0;
        var p = new JobProcessor(_ => { calls++; return true; });
        p.Run([new Job("a", "x"), new Job("a", "x"), new Job("b", "y")]);
        p.Run([new Job("a", "x")]);
        Assert.SequenceEqual(new[] { "a:done", "a:skipped", "b:done", "a:skipped" }, p.Outcomes);
        Assert.Equal(2, calls);
    }

    [Test("A failure is retried after a 1 second delay and then succeeds")]
    public static void Retry()
    {
        var calls = 0;
        var p = new JobProcessor(_ => ++calls == 2);
        p.Run([new Job("a", "x")]);
        Assert.SequenceEqual(new[] { "a:done" }, p.Outcomes);
        Assert.Equal(2, calls);
        Assert.SequenceEqual(new[] { TimeSpan.FromSeconds(1) }, p.Delays);
    }

    [Test("An exception counts as a failure and does not stop the next job")]
    public static void Exceptions()
    {
        var p = new JobProcessor(j => j.Payload == "boom" ? throw new InvalidOperationException() : true);
        p.Run([new Job("a", "boom"), new Job("b", "ok")]);
        Assert.SequenceEqual(new[] { "a:dead", "b:done" }, p.Outcomes);
    }

    [Test("After maxAttempts failures the job is dead, with delays of 1s, 2s and 4s")]
    public static void Dead()
    {
        var calls = 0;
        var p = new JobProcessor(_ => { calls++; return false; }, maxAttempts: 4);
        p.Run([new Job("a", "x")]);
        Assert.Equal(4, calls);
        Assert.SequenceEqual(new[] { "a:dead" }, p.Outcomes);
        Assert.SequenceEqual(new[] { "a" }, p.DeadLetters.Select(j => j.Id));
        Assert.SequenceEqual(new[] { 1.0, 2.0, 4.0 }, p.Delays.Select(d => d.TotalSeconds));
    }

    [Test("A dead job is not marked done, so it can be tried again later")]
    public static void Dead_is_not_done()
    {
        var fail = true;
        var p = new JobProcessor(_ => !fail, maxAttempts: 2);
        p.Run([new Job("a", "x")]);
        fail = false;
        p.Run([new Job("a", "x")]);
        Assert.SequenceEqual(new[] { "a:dead", "a:done" }, p.Outcomes);
    }
}
