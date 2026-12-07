public static class Tests
{
    private sealed class FakeSender(int failures = 0) : IEmailSender
    {
        public int Calls;
        public readonly List<(EmailMessage Message, string Key)> Sent = [];
        public void Send(EmailMessage message, string apiKey)
        {
            Calls++;
            if (Calls <= failures) throw new TimeoutException("provider is down");
            Sent.Add((message, apiKey));
        }
    }

    private static Dictionary<string, string?> Config(string? key) => new() { ["Email:ApiKey"] = key };
    private static readonly Dictionary<string, string> Values = new() { ["name"] = "Keyboard", ["stock"] = "3" };
    private const string Template = "<p>{{name}}: {{stock}} left</p>";

    [Test("A missing or blank Email:ApiKey stops the outbox from being created")]
    public static void Missing_key()
    {
        Assert.Throws<InvalidOperationException>(() => new EmailOutbox(Config(null), new FakeSender()));
        Assert.Throws<InvalidOperationException>(() => new EmailOutbox(Config("  "), new FakeSender()));
        Assert.Throws<InvalidOperationException>(() => new EmailOutbox(new Dictionary<string, string?>(), new FakeSender()));
    }

    [Test("The key from configuration is the one used to send")]
    public static void Key_from_config()
    {
        var sender = new FakeSender();
        var outbox = new EmailOutbox(Config("key-from-secrets"), sender);
        outbox.Enqueue("a@shop.example", "Low stock", Template, Values);
        outbox.Dispatch();
        Assert.Equal("key-from-secrets", sender.Sent.Single().Key);
    }

    [Test("Enqueue only records the message: nothing is sent during the request")]
    public static void Enqueue_does_not_send()
    {
        var sender = new FakeSender();
        var outbox = new EmailOutbox(Config("k"), sender);
        var entry = outbox.Enqueue("a@shop.example", "Low stock", Template, Values);
        Assert.Equal(0, sender.Calls);
        Assert.Equal("pending", entry.Status);
        Assert.Equal("<p>Keyboard: 3 left</p>", entry.Message.HtmlBody);
    }

    [Test("Template values are HTML-encoded")]
    public static void Encoded()
    {
        var outbox = new EmailOutbox(Config("k"), new FakeSender());
        var entry = outbox.Enqueue("a@shop.example", "Low stock", Template,
            new Dictionary<string, string> { ["name"] = "<script>alert(1)</script>", ["stock"] = "1 & 2" });
        Assert.Equal("<p>&lt;script&gt;alert(1)&lt;/script&gt;: 1 &amp; 2 left</p>", entry.Message.HtmlBody);
    }

    [Test("A provider that fails twice: sent on the third dispatch")]
    public static void Retries()
    {
        var sender = new FakeSender(failures: 2);
        var outbox = new EmailOutbox(Config("k"), sender);
        var entry = outbox.Enqueue("a@shop.example", "Low stock", Template, Values);
        Assert.Equal(0, outbox.Dispatch());
        Assert.Equal(0, outbox.Dispatch());
        Assert.Equal("pending", entry.Status);
        Assert.Equal(1, outbox.Dispatch());
        Assert.Equal("sent", entry.Status);
        Assert.Equal(3, entry.Attempts);
        Assert.Equal(0, outbox.Dispatch()); // a sent message is never sent again
        Assert.Equal(3, sender.Calls);
    }

    [Test("After maxAttempts failures the message is failed and no longer tried")]
    public static void Gives_up()
    {
        var sender = new FakeSender(failures: 100);
        var outbox = new EmailOutbox(Config("k"), sender, maxAttempts: 3);
        var entry = outbox.Enqueue("bad@shop.example", "Low stock", Template, Values);
        for (var i = 0; i < 5; i++) outbox.Dispatch();
        Assert.Equal("failed", entry.Status);
        Assert.Equal(3, sender.Calls);
    }
}
