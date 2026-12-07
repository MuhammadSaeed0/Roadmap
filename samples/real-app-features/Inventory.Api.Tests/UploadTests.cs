using System.Net;
using System.Net.Http.Headers;

namespace Inventory.Api.Tests;

public class UploadTests
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4];
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4];

    private static MultipartFormDataContent Form(byte[] bytes, string fileName, string contentType = "image/png")
    {
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        return new MultipartFormDataContent { { file, "file", fileName } };
    }

    [Fact]
    public async Task Upload_without_signing_in_is_401()
    {
        using var app = new TestApp();
        var response = await app.CreateClient().PostAsync("/api/products/1/image", Form(Png, "a.png"));
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task A_real_png_is_stored_under_a_new_name_and_served_back()
    {
        using var app = new TestApp();
        var client = app.SignedIn();

        var response = await client.PostAsync("/api/products/1/image", Form(Png, "../../evil name.png"));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var stored = Assert.Single(Directory.GetFiles(app.StorageRoot));
        Assert.DoesNotContain("evil", stored);
        Assert.EndsWith(".png", stored);

        var download = await client.GetAsync("/api/products/1/image");
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal("image/png", download.Content.Headers.ContentType?.MediaType);
        Assert.Equal("nosniff", download.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal(Png, await download.Content.ReadAsByteArrayAsync());
    }

    [Fact]
    public async Task A_file_over_the_limit_is_413_and_nothing_is_written()
    {
        using var app = new TestApp();
        var big = new byte[2 * 1024 * 1024 + 1];
        Png.CopyTo(big, 0);

        var response = await app.SignedIn().PostAsync("/api/products/1/image", Form(big, "big.png"));

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, response.StatusCode);
        Assert.False(Directory.Exists(app.StorageRoot) && Directory.GetFiles(app.StorageRoot).Length > 0);
    }

    [Theory]
    [InlineData("not an image", "photo.png")]          // a renamed text file: the bytes decide, not the name
    [InlineData("<svg onload=alert(1)>", "photo.png")] // an SVG can carry script, so it is not on the list
    public async Task A_file_that_is_not_an_allowed_image_is_400(string text, string fileName)
    {
        using var app = new TestApp();
        var response = await app.SignedIn().PostAsync("/api/products/1/image",
            Form(System.Text.Encoding.UTF8.GetBytes(text), fileName));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task A_jpeg_named_png_is_400()
    {
        using var app = new TestApp();
        var response = await app.SignedIn().PostAsync("/api/products/1/image", Form(Jpeg, "photo.png", "image/png"));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task An_empty_file_is_400_and_an_unknown_product_is_404()
    {
        using var app = new TestApp();
        var client = app.SignedIn();
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsync("/api/products/1/image", Form([], "a.png"))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsync("/api/products/99/image", Form(Png, "a.png"))).StatusCode);
    }
}
