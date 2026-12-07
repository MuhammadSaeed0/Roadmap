public enum OrderStatus { Pending = 0, Paid = 1, Shipped = 2, Delivered = 3 }

[Flags]
public enum Permission { None = 0, Read = 1, Write = 2, Delete = 4, Admin = 8 }

// Parse text from a request: names only, never raw numbers.
public static OrderStatus? ParseStatus(string text) =>
    !int.TryParse(text, out _)
    && Enum.TryParse<OrderStatus>(text, ignoreCase: true, out var status)
    && Enum.IsDefined(status) ? status : null;

var perms = Permission.Read | Permission.Write;
perms &= ~Permission.Write;                       // revoke
bool canDelete = perms.HasFlag(Permission.Delete); // test
