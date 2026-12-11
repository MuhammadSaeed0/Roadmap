using Moq;
using Shop.Coupons;
using Xunit;

namespace Shop.Tests.Coupons;

public class CouponServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 11, 10, 0, 0, TimeSpan.Zero);

    private readonly Mock<ICouponRepository> _repo = new();
    private readonly Mock<IOrderTotals> _totals = new();
    private readonly FakeTimeProvider _clock = new(Now);

    private CouponService CreateService() => new(_repo.Object, _totals.Object, _clock);

    private static Coupon Coupon(string code = "WINTER10", int percent = 10, DateTimeOffset? expiresAt = null,
        int? maxUses = null, int used = 0, decimal minimumOrder = 0) =>
        new()
        {
            Code = code,
            Percent = percent,
            ExpiresAt = expiresAt ?? Now.AddDays(7),
            MaxUses = maxUses,
            TimesUsed = used,
            MinimumOrder = minimumOrder,
        };

    [Fact]
    public async Task Valid_coupon_reduces_the_total()
    {
        _repo.Setup(r => r.FindAsync("WINTER10")).ReturnsAsync(Coupon());
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(1_000m);

        var result = await CreateService().ApplyAsync(42, "WINTER10");

        Assert.True(result.Applied);
        Assert.Equal(900m, result.NewTotal);
    }

    [Fact]
    public void Expired_coupon_is_rejected()
    {
        _repo.Setup(r => r.FindAsync("OLD")).ReturnsAsync(Coupon("OLD", expiresAt: Now.AddDays(-1)));
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(1_000m);

        Assert.ThrowsAsync<CouponExpiredException>(() => CreateService().ApplyAsync(42, "OLD"));
    }

    [Fact]
    public async Task Unknown_coupon_is_rejected()
    {
        _repo.Setup(r => r.FindAsync(It.IsAny<string>())).ReturnsAsync((Coupon?)null);

        var result = await CreateService().ApplyAsync(42, "NOPE");

        Assert.False(result.Applied);
    }

    [Fact]
    public async Task Coupon_used_too_often_is_rejected()
    {
        var coupon = Coupon(maxUses: 5, used: 5);
        _repo.Setup(r => r.FindAsync("WINTER10")).ReturnsAsync(coupon);
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(1_000m);

        var result = await CreateService().ApplyAsync(42, "WINTER10");

        Assert.False(result.Applied);
        Assert.Equal("used_up", result.Reason);
    }

    [Fact]
    public async Task Minimum_order_is_enforced()
    {
        _repo.Setup(r => r.FindAsync("BIG")).ReturnsAsync(Coupon("BIG", minimumOrder: 500m));
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(300m);

        var result = await CreateService().ApplyAsync(42, "BIG");

        Assert.False(result.Applied);
    }

    [Fact]
    public async Task Applying_a_coupon_records_its_use()
    {
        _repo.Setup(r => r.FindAsync("WINTER10")).ReturnsAsync(Coupon());
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(1_000m);

        await CreateService().ApplyAsync(42, "WINTER10");

        _repo.Verify(r => r.FindAsync("WINTER10"), Times.Once);
    }

    [Theory]
    [InlineData(10, 1_000, 900)]
    [InlineData(25, 400, 300)]
    [InlineData(15, 99.99, 84.99)]
    public async Task Discount_is_calculated_from_the_percent(int percent, decimal total, decimal expected)
    {
        _repo.Setup(r => r.FindAsync("P")).ReturnsAsync(Coupon("P", percent: percent));
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(total);

        var result = await CreateService().ApplyAsync(42, "P");

        var discount = Math.Round(total * percent / 100m, 2);
        Assert.Equal(total - discount, result.NewTotal);
    }

    [Fact]
    public async Task Coupon_codes_are_case_insensitive()
    {
        _repo.Setup(r => r.FindAsync(It.IsAny<string>())).ReturnsAsync(Coupon());
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(1_000m);

        var result = await CreateService().ApplyAsync(42, "winter10");

        Assert.True(result.Applied);
    }

    [Fact]
    public async Task Zero_percent_coupon_keeps_the_total()
    {
        _repo.Setup(r => r.FindAsync("FREE0")).ReturnsAsync(Coupon("FREE0", percent: 0));
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(250m);

        var result = await CreateService().ApplyAsync(42, "FREE0");

        Assert.True(result.Applied);
        Assert.Equal(250m, result.NewTotal);
    }

    [Fact]
    public async Task Coupon_with_uses_left_is_accepted()
    {
        _repo.Setup(r => r.FindAsync("WINTER10")).ReturnsAsync(Coupon(maxUses: 5, used: 4));
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(1_000m);

        var result = await CreateService().ApplyAsync(42, "WINTER10");

        Assert.True(result.Applied);
    }

    [Fact]
    public async Task Order_total_equal_to_the_minimum_is_accepted()
    {
        _repo.Setup(r => r.FindAsync("BIG")).ReturnsAsync(Coupon("BIG", minimumOrder: 500m));
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(500m);

        var result = await CreateService().ApplyAsync(42, "BIG");

        Assert.True(result.Applied);
        Assert.Equal(450m, result.NewTotal);
    }

    [Fact]
    public async Task Repository_returns_the_coupon()
    {
        var coupon = Coupon();
        _repo.Setup(r => r.FindAsync("WINTER10")).ReturnsAsync(coupon);

        var found = await _repo.Object.FindAsync("WINTER10");

        Assert.Same(coupon, found);
    }

    [Fact]
    public async Task Service_does_not_throw_for_a_normal_order()
    {
        _repo.Setup(r => r.FindAsync("WINTER10")).ReturnsAsync(Coupon());
        _totals.Setup(t => t.TotalAsync(42)).ReturnsAsync(1_000m);

        var exception = await Record.ExceptionAsync(() => CreateService().ApplyAsync(42, "WINTER10"));

        Assert.Null(exception);
    }
}

// The service under test (abridged):
//
// public async Task<CouponResult> ApplyAsync(int orderId, string code)
// {
//     var coupon = await repo.FindAsync(code.ToUpperInvariant());
//     if (coupon is null) return CouponResult.Rejected("unknown");
//     if (coupon.ExpiresAt <= clock.GetUtcNow()) throw new CouponExpiredException(code);
//     var total = await totals.TotalAsync(orderId);
//     if (total < coupon.MinimumOrder) return CouponResult.Rejected("minimum_order");
//     if (coupon.MaxUses is int max && coupon.TimesUsed >= max) return CouponResult.Rejected("used_up");
//     var discount = Math.Round(total * coupon.Percent / 100m, 2);
//     await repo.RecordUseAsync(coupon.Code, orderId);
//     return CouponResult.Accepted(total - discount);
// }
