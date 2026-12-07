const FORMS: Record<string, string> = {
  zero: "ولا مهمة",
  one: "مهمة واحدة",
  two: "مهمتين",
  few: "{n} مهام",
  many: "{n} مهمة",
  other: "{n} مهمة",
};

function formatTasks(n: number, digits: "latn" | "arab"): string {
  const form = FORMS[new Intl.PluralRules("ar").select(n)];
  const number = new Intl.NumberFormat("ar-EG", { numberingSystem: digits }).format(n);
  return form.replace("{n}", number);
}

console.log(formatTasks(3, "latn"));
