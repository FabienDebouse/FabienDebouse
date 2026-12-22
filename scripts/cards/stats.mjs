// Contribution totals, streaks and language share.
import { borderGradient, color, languageColor, round, svg, text } from "../lib/theme.mjs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const formatDate = (iso, withYear = false) => {
  const [year, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}${withYear ? `, ${year}` : ""}`;
};
const formatRange = ({ start, end }) => {
  if (!start) return "No active streak";
  return start === end ? formatDate(start) : `${formatDate(start)} - ${formatDate(end)}`;
};
const number = (value) => value.toLocaleString("en-US");

function ring(cx, cy, value) {
  const radius = 38;
  const length = round(2 * Math.PI * radius);
  const flame = `M${cx} ${cy - radius - 17}c7 7 11 11 11 18a11 11 0 0 1-22 0c0-4 2-6 4-8 1 2 2 3 3 3 2-4 2-8 4-13z`;
  return (
    `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${color.line}" stroke-width="5"/>` +
    `<circle class="ring" cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="url(#edge)" stroke-width="5" stroke-dasharray="${length}" transform="rotate(-90 ${cx} ${cy})"/>` +
    `<path d="${flame}" fill="${color.magenta}" stroke="${color.ink}" stroke-width="5" paint-order="stroke"/>` +
    text(cx, cy + 10, number(value), { size: 28, weight: 700, anchor: "middle" })
  );
}

export function statsCard(config, data, { mobile = false } = {}) {
  const width = mobile ? 480 : 1000;
  const margin = mobile ? 24 : 40;
  const column = width / 3;
  const top = 78;
  const small = mobile ? 11 : 13;
  const label = mobile ? 12 : 14;

  const headline = (index, value, title, note) => {
    const cx = column * (index + 0.5);
    return (
      text(cx, top + 10, value, { size: 30, weight: 700, anchor: "middle" }) +
      text(cx, top + 62, title, { size: label, fill: color.lilac, anchor: "middle" }) +
      text(cx, top + 84, note, { size: small, fill: color.muted, anchor: "middle" })
    );
  };
  const separators = [1, 2]
    .map((i) => `<path d="M${round(column * i)} ${top - 38}v126" stroke="${color.cyan}" stroke-opacity=".55"/>`)
    .join("");

  const rows = [
    ["Contributions (12 months)", number(data.year.contributions)],
    ["Active days (12 months)", number(data.year.activeDays)],
    ["Busiest day", number(data.year.bestDay)],
    ["Repositories (incl. private)", number(data.repositories)],
  ];
  const listTop = top + 138;
  const listWidth = mobile ? width - margin * 2 : 380;
  const list = rows
    .map(([key, value], i) => {
      const y = listTop + 32 + i * 27;
      return (
        text(margin, y, key, { size: 14 }) +
        text(margin + listWidth, y, value, { size: 14, weight: 700, fill: color.pink, anchor: "end" })
      );
    })
    .join("\n");

  const langX = mobile ? margin : margin + listWidth + 70;
  const langY = mobile ? listTop + 170 : listTop;
  const langWidth = width - margin - langX;
  const total = data.languages.reduce((sum, { percent }) => sum + percent, 0);
  let offset = langX;
  const bar = data.languages
    .map(({ name, color: fill, percent }) => {
      const part = (percent / total) * langWidth;
      const rect = `<rect x="${round(offset, 2)}" y="${langY + 20}" width="${round(part + 0.5, 2)}" height="10" fill="${languageColor[name] ?? fill ?? color.lilac}"/>`;
      offset += part;
      return rect;
    })
    .join("");
  const half = Math.ceil(data.languages.length / 2);
  const legend = data.languages
    .map(({ name, color: fill, percent }, i) => {
      const x = langX + (i < half ? 0 : langWidth / 2 + 8);
      const y = langY + 58 + (i % half) * 25;
      return (
        `<circle cx="${round(x + 5)}" cy="${y - 5}" r="5" fill="${languageColor[name] ?? fill ?? color.lilac}"/>` +
        text(x + 18, y, `${name} ${percent.toFixed(1)}%`, { size: 13 })
      );
    })
    .join("\n");

  const height = langY + 58 + half * 25 + 6;
  return svg({
    width,
    height,
    title: `${number(data.total)} contributions since ${data.since.slice(0, 4)}, current streak ${data.currentStreak.length} days, longest streak ${data.longestStreak.length} days. Languages: ${data.languages.map((l) => `${l.name} ${l.percent}%`).join(", ")}`,
    style: `.ring{animation:ring 1.6s ease-out backwards}.bar{animation:bar 1.2s ease-out backwards;transform-origin:${langX}px 0}@keyframes ring{from{stroke-dashoffset:239}}@keyframes bar{from{transform:scaleX(0)}}`,
    defs:
      borderGradient("edge", width, height, false) +
      `<clipPath id="bar"><rect x="${langX}" y="${langY + 20}" width="${langWidth}" height="10" rx="5"/></clipPath>`,
    body: `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" fill="${color.ink}" stroke="${color.line}"/>
${headline(0, number(data.total), "Total contributions", `Since ${mobile ? data.since.slice(0, 4) : formatDate(data.since, true)}`)}
${separators}
${ring(width / 2, top, data.currentStreak.length)}
${text(width / 2, top + 62, "Current streak", { size: label, fill: color.pink, weight: 700, anchor: "middle" })}
${text(width / 2, top + 84, formatRange(data.currentStreak), { size: small, fill: color.muted, anchor: "middle" })}
${headline(2, number(data.longestStreak.length), "Longest streak", formatRange(data.longestStreak))}
${text(margin, listTop, "GITHUB.STATS", { size: 14, fill: color.cyan, weight: 700 })}
${list}
${text(langX, langY, "MOST.USED.LANGUAGES", { size: 14, fill: color.cyan, weight: 700 })}
<g clip-path="url(#bar)"><g class="bar">${bar}</g></g>
${legend}`,
  });
}
