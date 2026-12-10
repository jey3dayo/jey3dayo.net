type WhoamiValue = string | readonly string[];

interface WhoamiLine {
  key: string;
  tokens: string[];
}

const toTokens = (value: WhoamiValue, trailing: string): string[] => {
  if (typeof value === "string") {
    return [`${JSON.stringify(value)}${trailing}`];
  }
  if (value.length === 0) {
    return [`[]${trailing}`];
  }
  const last = value.length - 1;
  return value.map((item, index) => {
    const open = index === 0 ? "[" : "";
    const close = index === last ? `]${trailing}` : ",";
    return `${open}${JSON.stringify(item)}${close}`;
  });
};

export function toWhoamiLines(entries: readonly (readonly [string, WhoamiValue])[]): WhoamiLine[] {
  return entries.map(([key, value], index) => ({
    key: JSON.stringify(key),
    tokens: toTokens(value, index < entries.length - 1 ? "," : ""),
  }));
}
