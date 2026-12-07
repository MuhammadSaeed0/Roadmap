public sealed record EmailMessage(string To, string Subject, string HtmlBody);

public interface IEmailSender
{
    void Send(EmailMessage message, string apiKey); // throws when the provider fails
}

public sealed class OutboxEntry(EmailMessage message)
{
    public Guid Id { get; } = Guid.NewGuid();
    public EmailMessage Message { get; } = message;
    public int Attempts { get; set; }
    public string Status { get; set; } = "pending"; // pending, sent or failed
}

public sealed class EmailOutbox
{
    // TODO: the secret is in the code. Read "Email:ApiKey" from config instead,
    // and throw InvalidOperationException when it is missing or blank.
    private const string ApiKey = "xkeysib-THIS-KEY-IS-IN-GIT";

    private readonly IEmailSender _sender;
    private readonly List<OutboxEntry> _entries = [];

    public EmailOutbox(IReadOnlyDictionary<string, string?> config, IEmailSender sender, int maxAttempts = 3)
    {
        _sender = sender;
    }

    public IReadOnlyList<OutboxEntry> Entries => _entries;

    public OutboxEntry Enqueue(string to, string subject, string template, IReadOnlyDictionary<string, string> values)
    {
        // TODO: do not send here; only record the message as "pending".
        // TODO: replace {{name}} with the HTML-encoded value (WebUtility.HtmlEncode).
        var html = values.Aggregate(template, (t, v) => t.Replace("{{" + v.Key + "}}", v.Value));
        var entry = new OutboxEntry(new EmailMessage(to, subject, html));
        _sender.Send(entry.Message, ApiKey);
        entry.Status = "sent";
        _entries.Add(entry);
        return entry;
    }

    public int Dispatch()
    {
        // TODO: try every pending entry once; count Attempts; mark "sent" on success,
        // and "failed" after maxAttempts failures. Return how many were sent.
        return 0;
    }
}
