// Contribution calendar eaten by a snake, with a progress bar that fills as it goes.
import { color, round, svg, text } from "../lib/theme.mjs";
import { planSnake } from "../lib/snake-path.mjs";

const CELL = 12;
const LEVELS = ["#1d1842", "#46318f", "#7c3aed", "#c13ad6", "#f72585"];
const STEP = 0.085; // seconds per cell
const LENGTH = 4;

export function snakeCard(data, { weeks = 53, width = 1000 } = {}) {
  const firstDay = new Date(data.days[0].date).getUTCDay();
  const totalColumns = Math.ceil((data.days.length + firstDay) / 7);
  const columns = Math.min(weeks, totalColumns);
  const cells = data.days
    .map(({ count }, i) => ({
      x: Math.floor((i + firstDay) / 7) - (totalColumns - columns),
      y: (i + firstDay) % 7,
      count,
    }))
    .filter(({ x }) => x >= 0);
  const margin = 24;
  const pitch = (width - margin * 2) / (columns + 1);
  const top = 74;
  const px = (x) => margin + (x + 0.5) * pitch + (pitch - CELL) / 2;
  const py = (y) => top + y * pitch;

  // Quartiles of the active days, as GitHub does, so one huge day does not flatten the rest.
  const active = cells.map(({ count }) => count).filter(Boolean).sort((a, b) => a - b);
  const bounds = [0.25, 0.5, 0.75].map((q) => active[Math.floor(q * (active.length - 1))] ?? 0);
  const level = (count) => (count === 0 ? 0 : 1 + bounds.filter((bound) => count > bound).length);

  const { path, eaten } = planSnake(cells, columns, LENGTH);
  const steps = path.length - 1;
  const duration = round(steps * STEP, 2);
  const timing = `dur="${duration}s" repeatCount="indefinite"`;

  const grid = cells
    .map(({ x, y, count }) => {
      const step = eaten.get(`${x},${y}`);
      const cell = `<use href="#c" x="${round(px(x))}" y="${round(py(y))}"`;
      if (step === undefined) return `${cell}/>`;
      const fill = LEVELS[level(count)];
      return `${cell} fill="${fill}"><animate attributeName="fill" calcMode="discrete" values="${fill};${LEVELS[0]}" keyTimes="0;${round(step / steps, 4)}" ${timing}/></use>`;
    })
    .join("");

  // Only corners are needed: motion between them is linear at constant speed.
  const corners = path.filter((point, i) => {
    const before = path[i - 1];
    const after = path[i + 1];
    return !before || !after || before[0] + after[0] !== 2 * point[0] || before[1] + after[1] !== 2 * point[1];
  });
  const track = corners
    .map(([x, y], i) => `${i ? "L" : "M"}${round(px(x) + CELL / 2)} ${round(py(y) + CELL / 2)}`)
    .join("");
  const snake = Array.from({ length: LENGTH }, (_, i) => {
    const size = CELL + 3 - i * 1.8;
    // Each segment follows the same track, one step behind the previous one.
    const begin = i === 0 ? 0 : round(i * STEP - duration, 3);
    return `<rect x="${round(-size / 2)}" y="${round(-size / 2)}" width="${round(size)}" height="${round(size)}" rx="4" fill="${i === 0 ? "#ffd3ef" : color.pink}"><animateMotion begin="${begin}s" ${timing} calcMode="paced"><mpath href="#track" xlink:href="#track"/></animateMotion></rect>`;
  })
    .reverse()
    .join("");

  const barY = round(py(7) + 22);
  const barWidth = width - margin * 2;
  const bites = [...eaten.values()];
  const widths = [0, ...bites.map((_, i) => round(((i + 1) / bites.length) * barWidth))];
  const times = [0, ...bites.map((step) => round(step / steps, 4))];
  const height = Math.round(barY + 28);

  return svg({
    width,
    height,
    title: `Contribution calendar: ${active.length} active days over the last ${columns} weeks, eaten one by one by a snake`,
    defs: `<rect id="c" width="${CELL}" height="${CELL}" rx="3"/><path id="track" d="${track}"/>`,
    body: `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" fill="${color.ink}" stroke="${color.line}"/>
${text(margin, 34, "CONTRIB.GRID", { size: 14, fill: color.cyan, weight: 700 })}
${text(margin + 122, 34, "./snake.sh --eat-commits", { size: 13, fill: color.muted })}
<g fill="${LEVELS[0]}">${grid}</g>
${snake}
<rect x="${margin}" y="${barY}" width="${barWidth}" height="6" rx="3" fill="${LEVELS[0]}"/>
<rect x="${margin}" y="${barY}" width="0" height="6" rx="3" fill="${color.magenta}"><animate attributeName="width" calcMode="discrete" values="${widths.join(";")}" keyTimes="${times.join(";")}" ${timing}/></rect>`,
  });
}
