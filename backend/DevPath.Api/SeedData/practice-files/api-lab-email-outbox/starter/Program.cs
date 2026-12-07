var config = new Dictionary<string, string?> { ["Email:ApiKey"] = "from-user-secrets" };
var provider = new FlakyProvider(failuresBeforeSuccess: 1);
var outbox = new EmailOutbox(config, provider);

outbox.Enqueue("purchasing@shop.example", "Low stock",
    "<p>Low stock: <b>{{name}}</b> ({{stock}} left)</p>",
    new Dictionary<string, string> { ["name"] = "Keyboard <script>", ["stock"] = "3" });

Console.WriteLine($"after the request: {outbox.Entries[0].Status}, provider calls: {provider.Calls}");
for (var round = 1; round <= 3; round++)
    Console.WriteLine($"dispatch {round}: sent {outbox.Dispatch()}, status {outbox.Entries[0].Status}, attempts {outbox.Entries[0].Attempts}");
Console.WriteLine(outbox.Entries[0].Message.HtmlBody);

sealed class FlakyProvider(int failuresBeforeSuccess) : IEmailSender
{
    public int Calls { get; private set; }
    public void Send(EmailMessage message, string apiKey)
    {
        if (++Calls <= failuresBeforeSuccess) throw new TimeoutException("provider is down");
    }
}
