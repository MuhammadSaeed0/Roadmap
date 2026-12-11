using System.Configuration;
using System.Data.SqlClient;
using System.Net.Mail;

namespace Billing.Legacy;

public static class InvoiceProcessor
{
    private const decimal LateFeePerDay = 25m;
    private const decimal MaxLateFee = 500m;

    public static void Process(int invoiceId)
    {
        var connectionString = ConfigurationManager.ConnectionStrings["Billing"].ConnectionString;
        using var connection = new SqlConnection(connectionString);
        connection.Open();

        string customerEmail;
        decimal amount;
        DateTime dueDate;
        bool paid;

        using (var cmd = new SqlCommand(
            "SELECT c.Email, i.Amount, i.DueDate, i.Paid FROM Invoices i " +
            "JOIN Customers c ON c.Id = i.CustomerId WHERE i.Id = " + invoiceId, connection))
        using (var reader = cmd.ExecuteReader())
        {
            if (!reader.Read()) return;
            customerEmail = reader.GetString(0);
            amount = reader.GetDecimal(1);
            dueDate = reader.GetDateTime(2);
            paid = reader.GetBoolean(3);
        }

        if (paid) return;

        // late fee: 25 per day after the due date, capped at 500
        var daysLate = DateTime.Now.Day - dueDate.Day;
        decimal fee = 0;
        if (daysLate > 0)
        {
            fee = Math.Min(daysLate * LateFeePerDay, MaxLateFee);
        }

        var total = amount + fee;

        using (var update = new SqlCommand(
            "UPDATE Invoices SET LateFee = @fee, Total = @total WHERE Id = @id", connection))
        {
            update.Parameters.AddWithValue("@fee", fee);
            update.Parameters.AddWithValue("@total", total);
            update.Parameters.AddWithValue("@id", invoiceId);
            update.ExecuteNonQuery();
        }

        var body = $"Dear customer,\n\nYour invoice #{invoiceId} of {amount:N2} EGP is overdue." +
                   (fee > 0 ? $"\nA late fee of {fee:N2} EGP was added. New total: {total:N2} EGP." : "") +
                   "\n\nBilling team";

        using (var smtp = new SmtpClient("mail.company.local", 25))
        {
            smtp.Send("billing@company.local", customerEmail, $"Invoice #{invoiceId} overdue", body);
        }

        var folder = @"C:\Billing\Reminders\" + DateTime.Now.ToString("yyyy-MM-dd");
        Directory.CreateDirectory(folder);
        File.WriteAllText(Path.Combine(folder, invoiceId + ".txt"), body);

        Console.WriteLine($"[{DateTime.Now:HH:mm:ss}] invoice {invoiceId}: fee {fee}, total {total}");
    }

    public static string FormatReference(int invoiceId, DateTime issuedAt) =>
        $"INV-{issuedAt:yyyyMM}-{invoiceId:D6}";

    public static bool IsWeekend(DateTime day) =>
        day.DayOfWeek is DayOfWeek.Friday or DayOfWeek.Saturday;

    public static decimal VatFor(decimal amount)
    {
        // 14% VAT, rounded to the nearest piastre
        return Math.Round(amount * 0.14m, 2, MidpointRounding.AwayFromZero);
    }

    public static void ProcessAll()
    {
        var connectionString = ConfigurationManager.ConnectionStrings["Billing"].ConnectionString;
        var ids = new List<int>();
        using (var connection = new SqlConnection(connectionString))
        {
            connection.Open();
            using var cmd = new SqlCommand("SELECT Id FROM Invoices WHERE Paid = 0 AND DueDate < GETDATE()", connection);
            using var reader = cmd.ExecuteReader();
            while (reader.Read()) ids.Add(reader.GetInt32(0));
        }

        foreach (var id in ids)
        {
            try
            {
                Process(id);
            }
            catch (Exception e)
            {
                Console.WriteLine($"invoice {id} failed: {e.Message}");
            }
        }
    }
}
