type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out[path] = value;
    else Object.assign(out, flatten(value, path));
  }
  return out;
}

function placeholderNames(text: string): string {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(m => m[1]).sort().join(",");
}

function compareTranslations(en: Tree, ar: Tree): { missing: string[]; extra: string[]; placeholders: string[] } {
  const e = flatten(en);
  const a = flatten(ar);
  const missing = Object.keys(e).filter(k => !(k in a)).sort();
  const extra = Object.keys(a).filter(k => !(k in e)).sort();
  const placeholders = Object.keys(e)
    .filter(k => k in a && placeholderNames(e[k]) !== placeholderNames(a[k]))
    .sort();
  return { missing, extra, placeholders };
}

console.log(compareTranslations({ a: "A" }, { b: "ب" }));
