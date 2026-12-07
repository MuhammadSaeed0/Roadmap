using Inventory.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace Inventory.Api.Features;

public sealed class StorageOptions
{
    /// <summary>A folder outside wwwroot. Nothing in it is served without the authorized endpoint below.</summary>
    public string Root { get; set; } = "";
    public long MaxImageBytes { get; set; } = 2 * 1024 * 1024;
}

public static class UploadEndpoints
{
    // Allowed types, decided by the first bytes of the file, never by its name or Content-Type.
    private static readonly (byte[] Magic, string[] Extensions, string StoredExtension, string ContentType)[] Allowed =
    [
        ([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], [".png"], ".png", "image/png"),
        ([0xFF, 0xD8, 0xFF], [".jpg", ".jpeg"], ".jpg", "image/jpeg"),
    ];

    public static void MapUploads(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/products/{id:int}/image", Upload)
            .RequireAuthorization()
            .DisableAntiforgery() // a header-authenticated API; a cookie form would need antiforgery
            .WithMetadata(new RequestSizeLimitAttribute(3 * 1024 * 1024)); // the body, with room for multipart headers

        app.MapGet("/api/products/{id:int}/image", Download).RequireAuthorization();
    }

    private static async Task<IResult> Upload(int id, IFormFile file, InventoryStore store, IOptions<StorageOptions> options)
    {
        var o = options.Value;
        if (file.Length == 0) return Results.BadRequest(new { error = "empty file" });
        if (file.Length > o.MaxImageBytes) return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
        if (!store.Read(products => products.Any(p => p.Id == id))) return Results.NotFound();

        var head = new byte[8];
        int read;
        await using (var s = file.OpenReadStream()) read = await s.ReadAtLeastAsync(head, head.Length, throwOnEndOfStream: false);
        var type = Allowed.FirstOrDefault(a => read >= a.Magic.Length && head.AsSpan(0, a.Magic.Length).SequenceEqual(a.Magic));
        if (type.Magic is null) return Results.BadRequest(new { error = "unsupported file type" });
        if (!type.Extensions.Contains(Path.GetExtension(file.FileName).ToLowerInvariant()))
            return Results.BadRequest(new { error = "the extension does not match the file" });

        Directory.CreateDirectory(o.Root);
        var stored = $"{Guid.NewGuid():N}{type.StoredExtension}"; // nothing from the client's name reaches the disk
        await using (var target = File.Create(Path.Combine(o.Root, stored)))
            await file.CopyToAsync(target);

        store.Write((products, _) =>
        {
            var product = products.Single(p => p.Id == id);
            product.ImageFile = stored; // the old file is now an orphan; the nightly cleanup removes it
            product.ImageContentType = type.ContentType;
            return 0;
        });
        return Results.Created($"/api/products/{id}/image", new { stored, contentType = type.ContentType });
    }

    private static IResult Download(int id, InventoryStore store, IOptions<StorageOptions> options, HttpContext http)
    {
        var image = store.Read(products => products.FirstOrDefault(p => p.Id == id) is { ImageFile: { } f } p ? (File: f, Type: p.ImageContentType!) : default);
        if (image.File is null) return Results.NotFound();

        http.Response.Headers.XContentTypeOptions = "nosniff";
        return TypedResults.PhysicalFile(Path.GetFullPath(Path.Combine(options.Value.Root, image.File)), image.Type);
    }
}
