using System.Net;
using System.Text.RegularExpressions;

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
    private readonly IEmailSender _sender;
    private readonly int _maxAttempts;
    private readonly string _apiKey;
    private readonly List<OutboxEntry> _entries = [];

    public EmailOutbox(IReadOnlyDictionary<string, string?> config, IEmailSender sender, int maxAttempts = 3)
    {
        // The key comes from configuration (user-secrets, Email__ApiKey), never from the code.
        _apiKey = config.TryGetValue("Email:ApiKey", out var key) && !string.IsNullOrWhiteSpace(key)
            ? key
            : throw new InvalidOperationException("Email:ApiKey is missing");
        _sender = sender;
        _maxAttempts = maxAttempts;
    }

    public IReadOnlyList<OutboxEntry> Entries => _entries;

    // Called from the request: it only records the message, so the request never waits for the provider.
    public OutboxEntry Enqueue(string to, string subject, string template, IReadOnlyDictionary<string, string> values)
    {
        var html = Regex.Replace(template, @"\{\{(\w+)\}\}", m =>
            values.TryGetValue(m.Groups[1].Value, out var v)
                ? WebUtility.HtmlEncode(v)
                : throw new KeyNotFoundException($"missing template value {m.Groups[1].Value}"));
        var entry = new OutboxEntry(new EmailMessage(to, subject, html));
        _entries.Add(entry);
        return entry;
    }

    // Called by the background sender: one attempt for every pending message.
    public int Dispatch()
    {
        var sent = 0;
        foreach (var entry in _entries.Where(e => e.Status == "pending"))
        {
            entry.Attempts++;
            try
            {
                _sender.Send(entry.Message, _apiKey);
                entry.Status = "sent";
                sent++;
            }
            catch (Exception)
            {
                if (entry.Attempts >= _maxAttempts) entry.Status = "failed";
            }
        }
        return sent;
    }
}
