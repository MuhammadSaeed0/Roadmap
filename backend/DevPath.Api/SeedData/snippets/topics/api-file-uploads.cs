// A safe image upload: size limit, real type from the first bytes, new name, private folder.
app.MapPost("/api/products/{id:int}/image", async (int id, IFormFile file, IOptions<StorageOptions> storage, AppDb db) =>
{
    if (file.Length == 0) return Results.BadRequest(new { error = "empty file" });

    var head = new byte[8];
    await using (var s = file.OpenReadStream()) await s.ReadExactlyAsync(head.AsMemory(0, Math.Min(8, (int)file.Length)));
    var ext = head.AsSpan(0, 8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }) ? ".png"
            : head.AsSpan(0, 3).SequenceEqual(new byte[] { 0xFF, 0xD8, 0xFF }) ? ".jpg"
            : null;
    if (ext is null) return Results.BadRequest(new { error = "unsupported file type" });

    var stored = $"{Guid.NewGuid():N}{ext}";                       // nothing from the client's name
    await using (var target = File.Create(Path.Combine(storage.Value.Root, stored))) // Root is outside wwwroot
        await file.CopyToAsync(target);

    var product = await db.Products.FindAsync(id);
    if (product is null) return Results.NotFound();
    product.ImageFile = stored;
    await db.SaveChangesAsync();
    return Results.Created($"/api/products/{id}/image", new { stored });
})
.RequireAuthorization()
.DisableAntiforgery()
.WithMetadata(new RequestSizeLimitAttribute(2 * 1024 * 1024));   // 413 above 2 MB
