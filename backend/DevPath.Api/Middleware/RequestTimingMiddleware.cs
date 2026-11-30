using System.Diagnostics;
using System.Globalization;
using DevPath.Api.Data;

namespace DevPath.Api.Middleware;

/// <summary>
/// A small custom middleware: logs every API request with its status code, duration and database round trips
/// using structured logging (the {Placeholders} become searchable properties), and reports the same numbers in a
/// Server-Timing header so the browser's network panel shows where a slow page spends its time.
/// Slow requests are logged as warnings so performance problems stand out.
/// </summary>
public class RequestTimingMiddleware(RequestDelegate next, ILogger<RequestTimingMiddleware> logger)
{
    private const int SlowRequestMs = 500;

    public async Task InvokeAsync(HttpContext context)
    {
        var sw = Stopwatch.StartNew();
        var queries = new QueryStats();
        context.Items[QueryCountingInterceptor.ItemKey] = queries;
        context.Response.OnStarting(() =>
        {
            context.Response.Headers.Append("Server-Timing", string.Create(CultureInfo.InvariantCulture,
                $"db;desc=\"{queries.Count} queries\";dur={queries.Milliseconds:0.#}, app;dur={sw.Elapsed.TotalMilliseconds:0.#}"));
            return Task.CompletedTask;
        });
        try
        {
            await next(context);
        }
        finally
        {
            sw.Stop();
            var level = sw.ElapsedMilliseconds > SlowRequestMs ? LogLevel.Warning : LogLevel.Information;
            logger.Log(level, "{Method} {Path}{Query} responded {StatusCode} in {ElapsedMs} ms with {Queries} queries ({DbMs} ms in the database)",
                context.Request.Method, context.Request.Path, SafeQuery(context.Request),
                context.Response.StatusCode, sw.ElapsedMilliseconds, queries.Count, Math.Round(queries.Milliseconds));
        }
    }

    // Verification and reset links carry one-time tokens in the query string; keep them out of the logs.
    private static string SafeQuery(HttpRequest request) =>
        request.Query.ContainsKey("token") ? "?token=[redacted]" : request.QueryString.Value ?? "";
}
