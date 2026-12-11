namespace Shop.Pricing;

public enum Tier { None, Silver, Gold, Platinum }

public record Customer(int Id, string Name, int Points, DateTime JoinedAt);

public class LoyaltyService
{
    private const int SilverPoints = 1_000;
    private const int GoldPoints = 5_000;
    private const int PlatinumPoints = 20_000;

    private readonly TimeProvider _clock;

    public LoyaltyService(TimeProvider clock) => _clock = clock;

    public Tier TierOf(Customer customer)
    {
        if (customer.Points >= PlatinumPoints) return Tier.Platinum;
        if (customer.Points >= GoldPoints) return Tier.Gold;
        if (customer.Points >= SilverPoints) return Tier.Silver;
        return Tier.None;
    }

    public int PercentFor(Tier tier) => tier switch
    {
        Tier.Silver => 5,
        Tier.Gold => 10,
        Tier.Platinum => 15,
        _ => 0
    };

    /// <summary>Returns what the customer pays after the loyalty discount.</summary>
    public decimal PriceAfterDiscount(Customer customer, decimal orderTotal)
    {
        if (orderTotal <= 0) throw new ArgumentOutOfRangeException(nameof(orderTotal));

        int percent = PercentFor(TierOf(customer));
        if (IsBirthdayMonth(customer)) percent += 5;

        decimal discount = orderTotal * (percent / 100);
        return Math.Round(orderTotal - discount, 2);
    }

    public int PointsEarned(decimal paid)
    {
        // one point for every full 10 EGP paid
        return (int)(paid / 10);
    }

    public int PointsToNextTier(Customer customer) => TierOf(customer) switch
    {
        Tier.None => SilverPoints - customer.Points,
        Tier.Silver => GoldPoints - customer.Points,
        Tier.Gold => PlatinumPoints - customer.Points,
        _ => 0
    };

    private bool IsBirthdayMonth(Customer customer)
    {
        var today = _clock.GetLocalNow();
        return customer.JoinedAt.Month == today.Month;
    }
}
