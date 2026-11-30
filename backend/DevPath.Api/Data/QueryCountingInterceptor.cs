using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace DevPath.Api.Data;

/// <summary>Database round trips made while serving one request, and the time the database took.</summary>
public sealed class QueryStats
{
    private int _count;
    private long _ticks;
    public int Count => _count;
    public double Milliseconds => TimeSpan.FromTicks(Interlocked.Read(ref _ticks)).TotalMilliseconds;

    public void Add(TimeSpan duration)
    {
        Interlocked.Increment(ref _count);
        Interlocked.Add(ref _ticks, duration.Ticks);
    }
}

/// <summary>
/// Counts every SQL command per HTTP request (RequestTimingMiddleware puts a <see cref="QueryStats"/> in the request's
/// items and reports it). On the hosted database each round trip costs 0.5–5 s, so the number of queries a page makes
/// is the main thing to keep low; this makes it visible in the logs and in the browser's Server-Timing panel.
/// </summary>
public sealed class QueryCountingInterceptor(IHttpContextAccessor http) : DbCommandInterceptor
{
    public const string ItemKey = "devpath.queryStats";

    private void Record(CommandExecutedEventData data)
    {
        if (http.HttpContext?.Items[ItemKey] is QueryStats stats) stats.Add(data.Duration);
    }

    public override DbDataReader ReaderExecuted(DbCommand command, CommandExecutedEventData eventData, DbDataReader result)
    {
        Record(eventData);
        return result;
    }

    public override ValueTask<DbDataReader> ReaderExecutedAsync(DbCommand command, CommandExecutedEventData eventData, DbDataReader result, CancellationToken cancellationToken = default)
    {
        Record(eventData);
        return ValueTask.FromResult(result);
    }

    public override object? ScalarExecuted(DbCommand command, CommandExecutedEventData eventData, object? result)
    {
        Record(eventData);
        return result;
    }

    public override ValueTask<object?> ScalarExecutedAsync(DbCommand command, CommandExecutedEventData eventData, object? result, CancellationToken cancellationToken = default)
    {
        Record(eventData);
        return ValueTask.FromResult(result);
    }

    public override int NonQueryExecuted(DbCommand command, CommandExecutedEventData eventData, int result)
    {
        Record(eventData);
        return result;
    }

    public override ValueTask<int> NonQueryExecutedAsync(DbCommand command, CommandExecutedEventData eventData, int result, CancellationToken cancellationToken = default)
    {
        Record(eventData);
        return ValueTask.FromResult(result);
    }
}
