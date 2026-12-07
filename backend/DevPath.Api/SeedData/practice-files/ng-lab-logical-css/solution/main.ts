const PROPERTIES: Record<string, string> = {
  "margin-left": "margin-inline-start",
  "margin-right": "margin-inline-end",
  "padding-left": "padding-inline-start",
  "padding-right": "padding-inline-end",
  "border-left": "border-inline-start",
  "border-right": "border-inline-end",
  "left": "inset-inline-start",
  "right": "inset-inline-end",
};

const VALUES: Record<string, Record<string, string>> = {
  "text-align": { left: "start", right: "end" },
  "float": { left: "inline-start", right: "inline-end" },
};

function toLogical(css: string): string {
  return css
    .split(";")
    .map(part => part.trim())
    .filter(part => part.length > 0)
    .map(declaration => {
      const colon = declaration.indexOf(":");
      const name = declaration.slice(0, colon).trim();
      const value = declaration.slice(colon + 1).trim();
      return `${PROPERTIES[name] ?? name}: ${VALUES[name]?.[value] ?? value};`;
    })
    .join(" ");
}

console.log(toLogical("margin-left: 8px; text-align: right;"));
