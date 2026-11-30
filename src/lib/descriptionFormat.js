// The editor stores ordinary text with a small set of Markdown markers.
export function escapeDescriptionText(text) {
  return text.replace(/([\\*])/g, "\\$1").replace(/^(?=- |### )/gm, "\\");
}

export function inlineDescriptionParts(line) {
  const tokens = line.match(/\\[\\*#-]|\*\*|[^\\*]+|[\\*]/g) || [];
  const parts = [];
  let text = "";
  let pendingBold = false;
  for (const token of tokens) {
    if (token !== "**") {
      text += token.startsWith("\\") && token.length === 2 ? token.slice(1) : token;
      continue;
    }
    // Preserve empty pairs (for example a literal divider "****").
    if (pendingBold && !text) parts.push({ text: "****", bold: false });
    if (text) parts.push({ text, bold: pendingBold });
    text = "";
    pendingBold = !pendingBold;
  }
  if (pendingBold) text = "**" + text;
  if (text) parts.push({ text, bold: false });
  return parts;
}

export function parseDescription(value) {
  const blocks = [];
  let current;
  for (const line of String(value ?? "").split(/\r\n?|\n/)) {
    if (!line.trim()) {
      current = undefined;
      continue;
    }
    const type = line.startsWith("### ") ? "heading" : line.startsWith("- ") ? "list" : "paragraph";
    if (type === "heading" || current?.type !== type) {
      current = { type, lines: [] };
      blocks.push(current);
    }
    current.lines.push(type === "heading" ? line.slice(4) : type === "list" ? line.slice(2) : line);
  }
  return blocks;
}

export function descriptionPlainText(value) {
  return parseDescription(value)
    .flatMap(({ lines }) => lines.map(line => inlineDescriptionParts(line).map(part => part.text).join("")))
    .join(" ").replace(/\s+/g, " ").trim();
}
