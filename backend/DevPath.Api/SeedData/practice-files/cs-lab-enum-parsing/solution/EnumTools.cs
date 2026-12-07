public enum OrderStatus { Pending = 0, Paid = 1, Shipped = 2, Delivered = 3, Cancelled = 4 }

[Flags]
public enum Permission { None = 0, Read = 1, Write = 2, Delete = 4, Admin = 8 }

public static class EnumTools
{
    public static bool TryParseStatus(string? text, out OrderStatus status)
    {
        status = default;
        if (string.IsNullOrWhiteSpace(text)) return false;
        var name = text.Trim();
        foreach (var value in Enum.GetValues<OrderStatus>())
        {
            if (string.Equals(value.ToString(), name, StringComparison.OrdinalIgnoreCase))
            {
                status = value;
                return true;
            }
        }
        return false;
    }

    public static Permission Grant(Permission current, Permission add) => current | add;

    public static Permission Revoke(Permission current, Permission remove) => current & ~remove;

    public static bool HasAll(Permission current, Permission required) => (current & required) == required;

    public static string Describe(Permission permissions)
    {
        if (permissions == Permission.None) return "none";
        var names = Enum.GetValues<Permission>()
            .Where(flag => flag != Permission.None && permissions.HasFlag(flag))
            .Select(flag => flag.ToString().ToLowerInvariant());
        return string.Join("+", names);
    }
}
