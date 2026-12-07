public enum OrderStatus { Pending = 0, Paid = 1, Shipped = 2, Delivered = 3, Cancelled = 4 }

[Flags]
public enum Permission { None = 0, Read = 1, Write = 2, Delete = 4, Admin = 8 }

public static class EnumTools
{
    // Accept only a real member name: any letter case, spaces around it are fine.
    // Reject numbers ("2"), unknown names, empty text, null and "Paid, Shipped".
    public static bool TryParseStatus(string? text, out OrderStatus status) =>
        Enum.TryParse(text, ignoreCase: true, out status);

    public static Permission Grant(Permission current, Permission add) => current | add;

    // Must remove the permissions even when the user doesn't have them.
    public static Permission Revoke(Permission current, Permission remove) => current ^ remove;

    // True only when every required permission is present.
    public static bool HasAll(Permission current, Permission required) => (current & required) != 0;

    // "none", or the single permissions in declared order, lower case, joined with "+": "read+delete".
    public static string Describe(Permission permissions) => throw new NotImplementedException();
}
