var cairo = TimeZoneInfo.FindSystemTimeZoneById("Africa/Cairo");

// Store moments in UTC...
DateTimeOffset placedAt = timeProvider.GetUtcNow();

// ...and convert only to show them.
var local = TimeZoneInfo.ConvertTime(placedAt, cairo);
var day = DateOnly.FromDateTime(local.DateTime); // the order's day in Cairo

// A local wall-clock time that may fall in a clock change.
var reminder = new DateTime(2026, 4, 24, 0, 30, 0);
if (cairo.IsInvalidTime(reminder)) reminder = reminder.AddHours(1);
var offset = cairo.IsAmbiguousTime(reminder) ? cairo.GetAmbiguousTimeOffsets(reminder).Max() : cairo.GetUtcOffset(reminder);
var at = new DateTimeOffset(reminder, offset);
