public static class Tests
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13];
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 16];
    private static readonly byte[] Pdf = [0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x37];
    private static readonly byte[] Exe = [0x4D, 0x5A, 0x90, 0x00, 3, 0, 0, 0];

    [Test("A real PNG is accepted as image/png")]
    public static void Png_ok()
    {
        var r = UploadValidator.Check("photo.png", Png);
        Assert.True(r.Ok, $"expected ok, got {r.Error}");
        Assert.Equal("image/png", r.ContentType);
    }

    [Test("JPEG (.jpg or .jpeg) and PDF are accepted by their first bytes")]
    public static void Jpeg_and_pdf()
    {
        Assert.Equal("image/jpeg", UploadValidator.Check("a.JPEG", Jpeg).ContentType);
        Assert.Equal("image/jpeg", UploadValidator.Check("a.jpg", Jpeg).ContentType);
        Assert.Equal("application/pdf", UploadValidator.Check("invoice.pdf", Pdf).ContentType);
    }

    [Test("An .exe renamed to .png is rejected as unsupported_type")]
    public static void Renamed_exe() => Assert.Equal("unsupported_type", UploadValidator.Check("virus.png", Exe).Error);

    [Test("A PNG named .pdf is rejected as extension_mismatch")]
    public static void Mismatch() => Assert.Equal("extension_mismatch", UploadValidator.Check("report.pdf", Png).Error);

    [Test("Empty files and files over the limit are rejected")]
    public static void Sizes()
    {
        Assert.Equal("empty", UploadValidator.Check("a.png", []).Error);
        var big = new byte[101];
        Png.CopyTo(big, 0);
        Assert.Equal("too_large", UploadValidator.Check("a.png", big, maxBytes: 100).Error);
        Assert.True(UploadValidator.Check("a.png", big, maxBytes: 101).Ok, "a file exactly at the limit is allowed");
    }

    [Test("The stored name is a new GUID with the detected extension, never the client's name")]
    public static void Stored_name()
    {
        var a = UploadValidator.Check("../../appsettings.png", Png);
        var b = UploadValidator.Check("../../appsettings.png", Png);
        Assert.True(System.Text.RegularExpressions.Regex.IsMatch(a.StoredName ?? "", "^[0-9a-f]{32}\\.png$"), $"got {a.StoredName}");
        Assert.False(a.StoredName == b.StoredName, "every upload gets its own name");
        Assert.Equal(".jpg", Path.GetExtension(UploadValidator.Check("x.jpeg", Jpeg).StoredName));
    }
}
