using System.Text.Json;
using DevPath.Api.Data;
using DevPath.Api.Data.Seeding;
using Microsoft.EntityFrameworkCore;

namespace DevPath.Api.Services;

/// <summary>Serves a topic's «Deeper layer» (seeded content, so it is cached per process).</summary>
public class DeepLayerService(AppDbContext db, ContentCache cache)
{
    private Task<Dictionary<int, string>> AllAsync() => cache.GetAsync("deep-layers", db.ShowDrafts, () =>
        db.TopicDeepLayers.AsNoTracking().ToDictionaryAsync(l => l.TopicId, l => l.ContentJson, CancellationToken.None));

    /// <summary>Whether the topic has a deeper layer, from the cache (no query on each topic page).</summary>
    public async Task<bool> HasAsync(int topicId) => (await AllAsync()).ContainsKey(topicId);

    public async Task<DeepLayerContent> GetAsync(int topicId, CancellationToken ct)
    {
        if (!(await AllAsync()).TryGetValue(topicId, out var json)) throw new NotFoundException("Deeper layer", topicId);
        return JsonSerializer.Deserialize<DeepLayerContent>(json, DbSeeder.DeepLayerJson)!;
    }
}
