// Small pieces: section title and contact buttons.
import { CHAR, color, round, svg, text } from "../lib/theme.mjs";
import { icons } from "./project.mjs";

export function sectionTitle(title, command, width) {
  const commandX = 16 + title.length * 15 * CHAR + 22;
  return svg({
    width,
    height: 44,
    title: `${title} ${command}`,
    style: `.caret{animation:blink 1.1s steps(1) infinite}@keyframes blink{50%{opacity:0}}`,
    body: `<rect x="1" y="1" width="${width - 2}" height="42" rx="10" fill="${color.ink}" stroke="${color.line}"/>
${text(16, 27, title, { size: 15, fill: color.cyan, weight: 700 })}
${text(commandX, 27, command, { size: 13, fill: color.muted })}
<rect class="caret" x="${round(commandX + command.length * 13 * CHAR + 6)}" y="15" width="8" height="15" fill="${color.magenta}"/>`,
  });
}

const linkIcons = {
  ...icons,
  portfolio: `<path d="M17 6a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM6 17h22M17 6c-7 7-7 15 0 22M17 6c7 7 7 15 0 22" fill="none" stroke="#fff" stroke-width="2.2"/>`,
  email: icons.hexomails,
};

export function linkButton({ id, label }) {
  const width = Math.round(48 + label.length * 14 * CHAR + 18);
  return svg({
    width,
    height: 42,
    title: label,
    body: `<rect x="1" y="1" width="${width - 2}" height="40" rx="10" fill="${color.ink}" stroke="${color.edge}"/>
<g transform="translate(10 6) scale(.88)">${linkIcons[id] ?? ""}</g>
${text(48, 26, label, { size: 14, weight: 700 })}`,
  });
}
