public sealed record UploadResult(bool Ok, string? Error, string? StoredName, string? ContentType)
{
    public static UploadResult Fail(string error) => new(false, error, null, null);
}

public static class UploadValidator
{
    public const long DefaultMaxBytes = 2 * 1024 * 1024;

    public static UploadResult Check(string fileName, byte[] content, long maxBytes = DefaultMaxBytes)
    {
        // TODO: this trusts the name the client sent. Instead:
        //  - "empty" for an empty file, "too_large" above maxBytes
        //  - detect PNG, JPEG or PDF from the first bytes, otherwise "unsupported_type"
        //  - "extension_mismatch" when the extension does not fit the detected type
        //  - store under a new GUID name with the detected extension
        if (fileName.EndsWith(".png"))
            return new UploadResult(true, null, fileName, "image/png");
        return UploadResult.Fail("unsupported_type");
    }
}
