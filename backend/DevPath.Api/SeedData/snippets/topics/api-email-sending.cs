// Email settings from configuration (never from code), and an outbox row saved with the data.
public sealed class EmailOptions
{
    [Required] public string Host { get; init; } = "";
    [Required, EmailAddress] public string From { get; init; } = "";
    [Required] public string ApiKey { get; init; } = "";  // user-secrets locally, Email__ApiKey in production
}

builder.Services.AddOptions<EmailOptions>()
    .Bind(builder.Configuration.GetSection("Email"))
    .ValidateDataAnnotations()
    .ValidateOnStart();                                    // no key: the app does not start

public async Task SetStockAsync(int id, int stock, CancellationToken ct)
{
    var product = await db.Products.FindAsync([id], ct) ?? throw new KeyNotFoundException();
    product.Stock = stock;
    if (stock < product.ReorderLevel)
        db.Outbox.Add(new OutboxMessage(
            To: "purchasing@shop.example",
            Subject: $"Low stock: {product.Name}",
            HtmlBody: $"<p>Low stock: <b>{WebUtility.HtmlEncode(product.Name)}</b> ({stock} left)</p>"));
    await db.SaveChangesAsync(ct);                         // the change and the email commit together
}
// A BackgroundService sends pending rows, marks them sent, and retries with 1, 2, 4 minute delays.
