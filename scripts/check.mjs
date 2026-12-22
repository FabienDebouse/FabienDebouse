// Guards what GitHub will not tell us: a broken SVG simply shows up as a missing image.
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const MAX_KB = 600;
const problems = [];

for (const name of await readdir(`${root}assets`)) {
  if (!name.endsWith(".svg") || name.startsWith("._")) continue;
  const content = await readFile(`${root}assets/${name}`, "utf8");
  const report = (message) => problems.push(`${name}: ${message}`);

  if (/\b(NaN|undefined|Infinity)\b/.test(content)) report("contains a value that failed to compute");
  if (/<(script|foreignObject|image)\b/.test(content)) report("uses an element GitHub blocks");
  const external = content.replace(/xmlns(:xlink)?="[^"]*"/g, "").match(/(?:href="|url\()['"]?(?:https?:|data:)[^"')]*/);
  if (external) report(`loads an external resource (${external[0]})`);
  if (content.length > MAX_KB * 1024) report(`weighs more than ${MAX_KB} KB`);

  const open = [];
  for (const [, closing, tag, selfClosing] of content.matchAll(/<(\/?)([a-zA-Z]+)(?:"[^"]*"|[^">])*?(\/?)>/g)) {
    if (closing) {
      if (open.pop() !== tag) report(`</${tag}> closes the wrong element`);
    } else if (!selfClosing) open.push(tag);
  }
  if (open.length > 0) report(`<${open.at(-1)}> is never closed`);

  // SMIL silently ignores an animation whose lists do not have matching lengths.
  for (const [animation] of content.matchAll(/<animate\b[^>]*>/g)) {
    const count = (attribute) => animation.match(new RegExp(`\\b${attribute}="([^"]*)"`))?.[1].split(";").length;
    const [values, times, splines] = ["values", "keyTimes", "keySplines"].map(count);
    if (times && values !== times) report(`animation has ${values} values for ${times} key times`);
    if (splines && splines !== values - 1) report(`animation has ${splines} splines for ${values} values`);
    const keyTimes = animation.match(/\bkeyTimes="([^"]*)"/)?.[1].split(";").map(Number) ?? [];
    if (keyTimes.some((time, i) => time > 1 || time < (keyTimes[i - 1] ?? 0))) report("animation key times go backwards");
  }
}

const readme = await readFile(`${root}README.md`, "utf8");
for (const [, path] of readme.matchAll(/(?:src|srcset)="\.\/([^"]+)"/g)) {
  await readFile(root + path).catch(() => problems.push(`README.md: ${path} does not exist`));
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("All SVGs and README images are valid.");
