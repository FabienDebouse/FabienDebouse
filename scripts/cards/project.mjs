// One card per project. Each is its own SVG so that it can carry its own link in the README.
import { CHAR, color, languageColor, round, svg, text, wrap } from "../lib/theme.mjs";

const WIDTH = 480;
const HEIGHT = 204;

// Drawn as paths in a 34 x 34 box: embedded pictures would weigh far more.
const line = (d, width = 2.8) =>
  `<path d="${d}" fill="none" stroke="#fff" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const icons = {
  mordica: line("M8 25V10l9 9 9-9v15", 3.4),
  sahbi: line("M24 11.5c-1.6-2-4-3-7-3-4 0-6.6 1.8-6.6 4.5 0 6.5 13.6 2.5 13.6 8.5 0 2.7-3 4.5-7 4.5-3.2 0-5.9-1.2-7.4-3.4", 3.4),
  hexonest: `<path transform="translate(7.5 4.2) scale(.0742)" fill="#fff" d="M0 80l60 26v132l68 43v63L0 265zM128 0l128 80v190l-59-28V108l-69-42zM85 155h107l-21 34H64z"/>`,
  hexomails: line("M7 10.500h20v13.500H7zM7.500 11l9.500 7.500 9.500-7.500"),
  hexotransfert: line("M11.500 15.500v-3a5.500 5.500 0 0 1 11 0v3M9 15.500h16v10.500H9zM17 19.500v3"),
  vps: line("M9 11l6 6-6 6M18 24h7.500", 3.2),
};

function age(date) {
  const days = Math.floor((Date.now() - Date.parse(date)) / 86_400_000);
  if (days < 1) return "today";
  if (days < 31) return `${days}d ago`;
  return days < 365 ? `${Math.floor(days / 30.4)}mo ago` : `${Math.floor(days / 365)}y ago`;
}

function donut(languages, cx, cy) {
  const radius = 34;
  const length = 2 * Math.PI * radius;
  let offset = 0;
  const arcs = languages.map(({ percent, fill }) => {
    const share = (percent / 100) * length;
    const arc = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${fill}" stroke-width="10" stroke-dasharray="${round(share)} ${round(length)}" stroke-dashoffset="${round(-offset)}"/>`;
    offset += share;
    return arc;
  });
  return (
    `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${color.line}" stroke-width="10"/>` +
    `<g transform="rotate(-90 ${cx} ${cy})">${arcs.join("")}</g>` +
    text(cx, cy + 5, `${Math.round(languages[0].percent)}%`, { size: 14, weight: 700, anchor: "middle" })
  );
}

export function projectCard(project, live) {
  const languages = (
    live?.languages ?? Object.entries(project.languages).map(([name, percent]) => ({ name, percent }))
  ).map((language) => ({ ...language, fill: languageColor[language.name] ?? language.color ?? color.lilac }));

  const description = wrap(project.description, 33)
    .map((row, i) => text(22, 113 + i * 17, row, { size: 12.5, fill: color.muted }))
    .join("");
  const legend = languages
    .map(({ name, percent, fill }, i) => {
      const y = 82 + i * 20;
      return `<circle cx="285" cy="${y - 4}" r="4" fill="${fill}"/>${text(294, y, `${name} ${Math.round(percent)}%`, { size: 11 })}`;
    })
    .join("");

  let tagX = 22;
  const tags = project.tags
    .map((tag) => {
      const width = round(tag.length * 11 * CHAR + 18);
      const pill = `<rect x="${round(tagX)}" y="166" width="${width}" height="21" rx="10.5" fill="${color.violet}" fill-opacity=".28" stroke="${color.violet}"/>${text(tagX + width / 2, 180.5, tag, { size: 11, anchor: "middle" })}`;
      tagX += width + 7;
      return pill;
    })
    .join("");

  const facts = [project.status];
  if (live?.stars > 0) facts.push(`${live.stars} ★`);
  if (live?.pushedAt) facts.push(age(live.pushedAt));
  const status = facts.join(" · ");
  const nameEnd = 68 + project.name.length * 19 * CHAR + 3;

  return svg({
    width: WIDTH,
    height: HEIGHT,
    title: `${project.name}: ${project.description} ${project.tags.join(", ")}. ${status}.`,
    style: `.caret{animation:blink 1.1s steps(1) infinite}.live{animation:pulse 2.4s ease-in-out infinite}@keyframes blink{50%{opacity:0}}@keyframes pulse{50%{opacity:.35}}`,
    body: `<rect x="1" y="1" width="${WIDTH - 2}" height="${HEIGHT - 2}" rx="12" fill="${color.ink}" stroke="${color.edge}"/>
<path d="M1 34H${WIDTH - 1}" stroke="${color.line}"/>
${text(22, 22, `~/${project.path}`, { size: 11.5, fill: color.muted })}
${text(WIDTH - 32, 22, status, { size: 11.5, anchor: "end" })}
<circle class="live" cx="${WIDTH - 22}" cy="18" r="4" fill="${project.status === "Beta" ? color.amber : color.green}"/>
<g transform="translate(22 50)"><rect width="34" height="34" rx="8" fill="${project.accent}"/>${icons[project.id] ?? ""}</g>
${text(68, 74, project.name, { size: 19, weight: 700 })}
<rect class="caret" x="${round(nameEnd)}" y="73" width="11" height="3" fill="${color.magenta}"/>
${description}
${legend}
${donut(languages, 430, 98)}
${tags}`,
  });
}
