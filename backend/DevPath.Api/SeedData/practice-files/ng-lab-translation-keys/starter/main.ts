type Tree = { [key: string]: string | Tree };

function compareTranslations(en: Tree, ar: Tree): { missing: string[]; extra: string[]; placeholders: string[] } {
  // TODO: flatten both files and compare keys and {{placeholders}}
  return { missing: [], extra: [], placeholders: [] };
}

console.log(compareTranslations({ a: "A" }, { b: "ب" }));
