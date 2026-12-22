// Shared look. GitHub shows SVGs through <img>: no script, no web font, no external file allowed.
export const color = {
  ink: "#0b0a1e",
  panel: "#120f30",
  line: "#2d2763",
  edge: "#4a3fa0",
  text: "#ece9ff",
  muted: "#9a93c7",
  cyan: "#67e8f9",
  violet: "#7c3aed",
  lilac: "#b79cff",
  magenta: "#f72585",
  pink: "#ff9ad5",
  green: "#4ade80",
  amber: "#febc2e",
};

export const languageColor = {
  Rust: "#dea584",
  TypeScript: "#3f8fe0",
  JavaScript: "#f1e05a",
  Vue: "#41b883",
  Dart: "#00c4b3",
  Go: "#00add8",
  Shell: "#89e051",
};

const FONT = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace";
/** Advance width of one character, in em. Holds for every font of the stack within a few percent. */
export const CHAR = 0.602;

export const escape = (value) =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const round = (value, digits = 1) => Number(value.toFixed(digits));

export function text(x, y, content, { size = 14, fill = color.text, weight, anchor } = {}) {
  const attributes = [
    `x="${round(x)}" y="${round(y)}" font-size="${size}" fill="${fill}"`,
    weight && `font-weight="${weight}"`,
    anchor && `text-anchor="${anchor}"`,
  ];
  return `<text ${attributes.filter(Boolean).join(" ")}>${escape(content)}</text>`;
}

export function wrap(content, maxChars) {
  const lines = [""];
  for (const word of content.split(" ")) {
    const line = lines.at(-1);
    if (line && line.length + word.length + 1 > maxChars) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

/** Cyan > violet > magenta gradient of the window borders, slowly rotating when animated. */
export const borderGradient = (id, width, height, animated = true) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${width}" y2="${height}">` +
  `<stop offset="0" stop-color="${color.cyan}"/><stop offset=".5" stop-color="${color.violet}"/><stop offset="1" stop-color="${color.magenta}"/>` +
  (animated
    ? `<animateTransform attributeName="gradientTransform" type="rotate" from="0 ${width / 2} ${height / 2}" to="360 ${width / 2} ${height / 2}" dur="12s" repeatCount="indefinite"/>`
    : "") +
  `</linearGradient>`;

export function svg({ width, height, title, style = "", defs = "", body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t" font-family="${FONT}">
<title id="t">${escape(title)}</title>
<style>${style}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs>${defs}</defs>
${body}
</svg>
`;
}
