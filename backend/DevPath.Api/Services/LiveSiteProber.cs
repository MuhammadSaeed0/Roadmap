using System.Net;
using System.Net.Sockets;
using DevPath.Api.Models;

namespace DevPath.Api.Services;

/// <summary>Checks whether a learner's live project link answers. Replaced by a fake in tests.</summary>
public interface ILiveSiteProber
{
    Task<LiveStatus> ProbeAsync(string url, CancellationToken ct);
}

/// <summary>
/// One HEAD request with a 10 second timeout. Any answer below 500 means the site is up (a 405 for HEAD, or a 404 on
/// the root of an API, still proves the host runs); a 5xx, a timeout or a network error means down. The link comes
/// from a learner, so the request only ever connects to public addresses on ports 80/443: the connect callback resolves
/// the host itself and refuses loopback, private, link-local and other internal ranges (also after a redirect).
/// </summary>
public class LiveSiteProber(HttpClient http, ILogger<LiveSiteProber> logger) : ILiveSiteProber
{
    public const string HttpClientName = "live-check";
    public static readonly TimeSpan Timeout = TimeSpan.FromSeconds(10);

    public async Task<LiveStatus> ProbeAsync(string url, CancellationToken ct)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps) return LiveStatus.Unknown;
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(Timeout);
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Head, uri);
            using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
            return (int)response.StatusCode < 500 ? LiveStatus.Up : LiveStatus.Down;
        }
        catch (BlockedAddressException)
        {
            return LiveStatus.Unknown;
        }
        catch (HttpRequestException e) when (e.InnerException is BlockedAddressException)
        {
            return LiveStatus.Unknown;
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return LiveStatus.Down;   // the 10 seconds ran out
        }
        catch (HttpRequestException e)
        {
            logger.LogInformation("Live check of {Host} failed: {Message}", uri.Host, e.Message);
            return LiveStatus.Down;
        }
    }

    /// <summary>The handler behind <see cref="HttpClientName"/>: connects only to public addresses on 80/443.</summary>
    public static SocketsHttpHandler CreateHandler() => new()
    {
        AllowAutoRedirect = true,
        MaxAutomaticRedirections = 3,
        UseCookies = false,
        ConnectTimeout = Timeout,
        ConnectCallback = async (context, ct) =>
        {
            var endpoint = context.DnsEndPoint;
            if (endpoint.Port is not (80 or 443)) throw new BlockedAddressException();
            var addresses = await Dns.GetHostAddressesAsync(endpoint.Host, ct);
            if (addresses.Length == 0 || addresses.Any(a => !IsPublic(a))) throw new BlockedAddressException();
            var socket = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
            try
            {
                await socket.ConnectAsync(new IPEndPoint(addresses[0], endpoint.Port), ct);
                return new NetworkStream(socket, ownsSocket: true);
            }
            catch
            {
                socket.Dispose();
                throw;
            }
        },
    };

    /// <summary>False for loopback, private, link-local, carrier-grade NAT, multicast and other non-public ranges.</summary>
    public static bool IsPublic(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        if (IPAddress.IsLoopback(address) || address.Equals(IPAddress.Any) || address.Equals(IPAddress.IPv6Any)) return false;
        if (address.AddressFamily == AddressFamily.InterNetwork)
        {
            var b = address.GetAddressBytes();
            return !(b[0] == 0 || b[0] == 10 || b[0] == 127 || b[0] >= 224
                || (b[0] == 100 && b[1] >= 64 && b[1] <= 127)
                || (b[0] == 169 && b[1] == 254)
                || (b[0] == 172 && b[1] >= 16 && b[1] <= 31)
                || (b[0] == 192 && b[1] == 168)
                || (b[0] == 192 && b[1] == 0 && b[2] == 0)
                || (b[0] == 198 && (b[1] == 18 || b[1] == 19)));
        }
        if (address.AddressFamily == AddressFamily.InterNetworkV6)
        {
            var b = address.GetAddressBytes();
            return !(address.IsIPv6LinkLocal || address.IsIPv6SiteLocal || address.IsIPv6Multicast
                || (b[0] & 0xFE) == 0xFC);   // fc00::/7 unique local
        }
        return false;
    }

    public sealed class BlockedAddressException() : Exception("The address is not a public internet address.");
}

/// <summary>Re-checks, once a day, the live links of projects listed on /showcase (only those: the owner turned sharing on).</summary>
public class LiveCheckService(IServiceScopeFactory scopes, ILogger<LiveCheckService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try { await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken); } catch (OperationCanceledException) { return; }
        using var timer = new PeriodicTimer(TimeSpan.FromHours(6));
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                await scope.ServiceProvider.GetRequiredService<ProjectLinksService>().RecheckShowcaseAsync(TimeSpan.FromHours(24), stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { return; }
            catch (Exception e)
            {
                logger.LogError(e, "Live link re-check failed");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
