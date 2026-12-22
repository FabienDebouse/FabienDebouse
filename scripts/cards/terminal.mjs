// Main window: particle portrait on the left, system info typed on the right.
import { borderGradient, CHAR, color, round, svg, text } from "../lib/theme.mjs";
import { morphStages } from "../lib/shapes.mjs";
import { rng } from "../lib/stipple.mjs";

const LOOP = 26; // seconds
const PORTRAIT_OUT = 9.4; // portrait starts to dissolve
const PORTRAIT_IN = 23.2; // portrait starts to come back
const FLIGHT = 1.9;
const MORPH_COUNT = 900;
const GROUP = 100; // small groups: repeated paths then sit within gzip's window

const LAYERS = [
  { stroke: "#8f70ff", width: 15 },
  { stroke: "#c58bff", width: 18 },
  { stroke: "#ffcdf0", width: 20.5 },
];

// Coordinates are written in tenths of a pixel to drop the decimal points. Each "M x y h1" is one dot.
const dots = (points) => points.map(([x, y]) => `M${Math.round(x * 10)} ${Math.round(y * 10)}h1`).join("");
const chunk = (list, size) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const at = (seconds) => round(seconds / LOOP, 4);

function scatter(points, { width, height }, random) {
  return points.map(([x, y]) => {
    const angle = Math.atan2(y - height / 2, x - width / 2) + (random() - 0.5) * 2.4;
    const distance = 25 + random() * 120;
    return [
      Math.min(width + 10, Math.max(-10, x + Math.cos(angle) * distance)),
      Math.min(height + 10, Math.max(-10, y + Math.sin(angle) * distance)),
    ];
  });
}

function portraitMarkup(portrait, animated) {
  const random = rng(5);
  const ease = `calcMode="spline" keyTimes="0;1" keySplines=".3 0 .2 1"`;
  const paths = portrait.layers
    .flatMap((points, layer) =>
      chunk(points, GROUP * 4).map((group) => {
        const { stroke, width } = LAYERS[layer];
        const home = dots(group);
        if (!animated) return `<path stroke="${stroke}" stroke-width="${width}" d="${home}"/>`;
        const away = dots(scatter(group, portrait, random));
        // Between both flights the layer is transparent, so it can fall back to its home position.
        return (
          `<path stroke="${stroke}" stroke-width="${width}" d="${home}">` +
          `<animate attributeName="d" begin="loop.begin+${PORTRAIT_OUT}s" dur="${FLIGHT}s" values="${home};${away}" ${ease}/>` +
          `<animate attributeName="d" begin="0s;loop.begin+${PORTRAIT_IN}s" dur="${FLIGHT}s" values="${away};${home}" ${ease}/>` +
          `</path>`
        );
      }),
    )
    .join("\n");
  const fade = animated
    ? `<animate id="loop" attributeName="visibility" begin="0s;loop.end" dur="${LOOP}s" values="visible"/>` +
      `<animate attributeName="opacity" dur="${LOOP}s" repeatCount="indefinite" values="1;1;0;0;1;1" keyTimes="0;${at(PORTRAIT_OUT + 0.3)};${at(PORTRAIT_OUT + 1.6)};${at(PORTRAIT_IN + 0.1)};${at(PORTRAIT_IN + 1.5)};1"/>` +
      `<animate attributeName="opacity" dur="1.3s" values="0;1"/>`
    : "";
  return `<g>${fade}${paths}</g>`;
}

function morphMarkup(portrait) {
  const [start, code, gear, logo] = morphStages(portrait, MORPH_COUNT);
  const legs = [
    { from: PORTRAIT_OUT, stage: code },
    { from: 14, stage: gear },
    { from: 18.4, stage: logo },
    { from: PORTRAIT_IN, stage: start },
  ];
  const groupCount = MORPH_COUNT / GROUP;
  const groups = Array.from({ length: groupCount }, (_, g) => {
    // Interleaved groups leave one after the other, which gives the flowing look.
    const pick = (stage) => dots(stage.filter((_, i) => i % groupCount === g));
    const values = [pick(start)];
    const times = [0];
    const splines = [];
    for (const { from, stage } of legs) {
      const leave = from + g * 0.055;
      values.push(values.at(-1), pick(stage));
      times.push(at(leave), at(leave + 1.35));
      splines.push("0 0 1 1", ".45 0 .15 1");
    }
    values.push(values.at(-1));
    times.push(1);
    splines.push("0 0 1 1");
    return `<path d="${values[0]}"><animate attributeName="d" dur="${LOOP}s" repeatCount="indefinite" calcMode="spline" keyTimes="${times.join(";")}" keySplines="${splines.join(";")}" values="${values.join(";")}"/></path>`;
  });
  return `<g stroke="${color.pink}" stroke-width="27" opacity="0"><animate attributeName="opacity" dur="${LOOP}s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;${at(PORTRAIT_OUT)};${at(PORTRAIT_OUT + 0.7)};${at(PORTRAIT_IN + 1)};${at(PORTRAIT_IN + 1.9)};1"/>
${groups.join("\n")}</g>`;
}

function infoMarkup(config, { x, y, width, size, lineHeight, animated }) {
  const char = size * CHAR;
  const right = x + width;
  let cursor = y;
  let step = 0;
  const lines = [];
  const add = (markup) => {
    const reveal = animated ? ` class="row" style="animation-delay:${round(0.35 + step++ * 0.11, 2)}s"` : "";
    lines.push(`<g${reveal}>${markup}</g>`);
    cursor += lineHeight;
  };

  add(text(x, cursor, "SYSTEM.INFO", { size, fill: color.cyan, weight: 700 }));
  cursor += lineHeight * 0.25;
  const chipWidth = config.prompt.length * char + 18;
  add(
    `<rect x="${x}" y="${round(cursor - size - 1)}" width="${round(chipWidth)}" height="${size + 8}" rx="3" fill="${color.violet}"/>` +
      text(x + 9, cursor, config.prompt, { size, weight: 700 }),
  );
  cursor += lineHeight * 0.25;

  for (const row of config.info) {
    if (row === null) cursor += lineHeight * 0.4;
    else if (typeof row === "string") add(text(x, cursor, `- ${row}`, { size, weight: 700 }));
    else {
      const [key, value] = row;
      const from = x + key.length * char + 8;
      const to = right - value.length * char - 8;
      const leader =
        to > from
          ? `<path d="M${round(from)} ${round(cursor - 3)}H${round(to)}" stroke="${color.edge}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="0 6"/>`
          : "";
      add(
        text(x, cursor, key, { size, fill: color.cyan, weight: 600 }) +
          leader +
          text(right, cursor, value, { size, anchor: "end" }),
      );
    }
  }
  cursor += lineHeight * 0.4;
  const outro = "› More about me and my projects below";
  add(
    text(x, cursor, outro, { size, fill: color.muted }) +
      `<rect class="caret" x="${round(x + outro.length * char + 8)}" y="${round(cursor - size + 2)}" width="${round(char)}" height="${size}" fill="${color.magenta}"/>`,
  );
  return { markup: lines.join("\n"), bottom: cursor - lineHeight };
}

export function terminalCard(config, portrait, { mobile = false, animated = true } = {}) {
  const width = mobile ? 480 : 1000;
  const margin = mobile ? 22 : 32;
  const bar = 44;
  const frame = {
    x: mobile ? (width - portrait.width) / 2 - 12 : margin,
    y: bar + 36,
    width: portrait.width + 24,
    height: portrait.height + 12,
  };
  const infoX = mobile ? margin : frame.x + frame.width + 34;
  const { markup, bottom } = infoMarkup(config, {
    x: infoX,
    y: mobile ? frame.y + frame.height + 42 : bar + 37,
    width: width - margin - infoX,
    size: mobile ? 13 : 14,
    lineHeight: mobile ? 22 : 21,
    animated,
  });
  const height = Math.round(Math.max(bottom, frame.y + frame.height) + 30);

  const corner = 18;
  const { x, y, width: w, height: h } = frame;
  const brackets = [
    `M${x} ${y + corner}V${y}h${corner}`,
    `M${x + w - corner} ${y}h${corner}v${corner}`,
    `M${x + w} ${y + h - corner}v${corner}h-${corner}`,
    `M${x + corner} ${y + h}h-${corner}v-${corner}`,
  ].join("");
  const windowRect = (attributes) =>
    `<rect x="4" y="4" width="${width - 8}" height="${height - 8}" rx="14" ${attributes}/>`;

  return svg({
    width,
    height,
    title: `${config.name}. ${config.info.filter(Array.isArray).map(([k, v]) => `${k}: ${v}`).join("; ")}`,
    style: `.row{animation:row .45s ease-out backwards}.caret{animation:blink 1.1s steps(1) infinite}@keyframes row{from{opacity:0;transform:translateX(-8px)}}@keyframes blink{50%{opacity:0}}`,
    defs:
      borderGradient("edge", width, height, animated) +
      `<linearGradient id="bg" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${color.panel}"/><stop offset="1" stop-color="${color.ink}"/></linearGradient>` +
      `<clipPath id="frame"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`,
    body: `${windowRect(`fill="url(#bg)"`)}
${windowRect(`fill="none" stroke="url(#edge)" stroke-width="7" opacity=".16"`)}
${windowRect(`fill="none" stroke="url(#edge)" stroke-width="2"`)}
<circle cx="28" cy="25" r="6" fill="#ff5f57"/><circle cx="48" cy="25" r="6" fill="${color.amber}"/><circle cx="68" cy="25" r="6" fill="#28c840"/>
${text(mobile ? width - margin : width / 2, 30, mobile ? "~/README.md" : `${config.prompt}: ~/README.md (zsh)`, { size: 13, fill: color.muted, anchor: mobile ? "end" : "middle" })}
<path d="M5 ${bar}H${width - 5}" stroke="${color.line}"/>
${text(x, y - 10, "VISUAL.MAP", { size: 11, fill: color.muted })}
<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color.ink}" stroke="${color.line}"/>
<g clip-path="url(#frame)"><g transform="translate(${x + 12} ${y + 12}) scale(.1)" fill="none" stroke-linecap="round">
${portraitMarkup(portrait, animated)}
${animated ? morphMarkup(portrait) : ""}
</g></g>
<path d="${brackets}" fill="none" stroke="${color.cyan}" stroke-width="2.5"/>
${markup}`,
  });
}
