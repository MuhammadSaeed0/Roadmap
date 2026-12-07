function formatTasks(n: number, digits: "latn" | "arab"): string {
  // TODO: pick the plural form with Intl.PluralRules and format n with Intl.NumberFormat
  return `${n} مهمة`;
}

console.log(formatTasks(3, "latn"));
