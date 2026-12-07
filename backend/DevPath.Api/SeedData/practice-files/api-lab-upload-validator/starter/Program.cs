byte[] png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3];
byte[] exe = [0x4D, 0x5A, 0x90, 0x00, 3, 0, 0, 0];

Show("photo.png", png);
Show("virus.png", exe);
Show("../../appsettings.png", png);
Show("empty.png", []);

static void Show(string name, byte[] content)
{
    var r = UploadValidator.Check(name, content);
    Console.WriteLine(r.Ok ? $"{name,-24} → stored as {r.StoredName} ({r.ContentType})" : $"{name,-24} → rejected: {r.Error}");
}
