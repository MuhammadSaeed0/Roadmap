public sealed record UploadResult(bool Ok, string? Error, string? StoredName, string? ContentType)
{
    public static UploadResult Fail(string error) => new(false, error, null, null);
}

public static class UploadValidator
{
    public const long DefaultMaxBytes = 2 * 1024 * 1024;

    // The allowed types: the first bytes of the file, the extensions that may carry it, and what we store.
    private static readonly (byte[] Magic, string[] Extensions, string StoredExtension, string ContentType)[] Allowed =
    [
        ([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], [".png"], ".png", "image/png"),
        ([0xFF, 0xD8, 0xFF], [".jpg", ".jpeg"], ".jpg", "image/jpeg"),
        ([0x25, 0x50, 0x44, 0x46, 0x2D], [".pdf"], ".pdf", "application/pdf"),
    ];

    public static UploadResult Check(string fileName, byte[] content, long maxBytes = DefaultMaxBytes)
    {
        if (content.Length == 0) return UploadResult.Fail("empty");
        if (content.Length > maxBytes) return UploadResult.Fail("too_large");

        foreach (var type in Allowed)
        {
            if (content.Length < type.Magic.Length || !content.AsSpan(0, type.Magic.Length).SequenceEqual(type.Magic))
                continue;

            var extension = Path.GetExtension(fileName).ToLowerInvariant();
            if (!type.Extensions.Contains(extension)) return UploadResult.Fail("extension_mismatch");

            // A new name: nothing the client sent reaches the disk.
            return new UploadResult(true, null, $"{Guid.NewGuid():N}{type.StoredExtension}", type.ContentType);
        }

        return UploadResult.Fail("unsupported_type");
    }
}
