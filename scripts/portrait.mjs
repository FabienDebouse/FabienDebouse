// One-off: turns a cut-out photo (transparent background) into particle coordinates.
// Usage: node scripts/portrait.mjs <photo.png> [data/portrait.json]
// Only the resulting points are committed, never the photo.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { decodePng } from "./lib/png.mjs";
import { stipple } from "./lib/stipple.mjs";

const [input, output = "data/portrait.json"] = process.argv.slice(2);
if (!input) throw new Error("Usage: node scripts/portrait.mjs <photo.png> [output.json]");

const COUNT = 6200;
const WIDTH = 480; // working resolution, finer than the output so eyes and mouth stay sharp
const OUTPUT_WIDTH = 330;
// Fraction of the photo to keep: head and collar.
const CROP = { x: 0.11, y: 0.035, width: 0.78, height: 0.78 };

const image = decodePng(await readFile(input));
const scale = (image.width * CROP.width) / WIDTH;
const HEIGHT = Math.floor((image.height * CROP.height) / scale);
const left = image.width * CROP.x;
const top = image.height * CROP.y;

// Box-filtered downscale to luminance + alpha.
const luminance = new Float32Array(WIDTH * HEIGHT);
const alpha = new Float32Array(WIDTH * HEIGHT);
for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    let l = 0;
    let a = 0;
    let n = 0;
    for (let sy = Math.floor(top + y * scale); sy < top + (y + 1) * scale && sy < image.height; sy++) {
      for (let sx = Math.floor(left + x * scale); sx < left + (x + 1) * scale && sx < image.width; sx++) {
        const i = (sy * image.width + sx) * image.channels;
        const opacity = image.channels === 4 ? image.pixels[i + 3] / 255 : 1;
        l +=
          opacity * (0.299 * image.pixels[i] + 0.587 * image.pixels[i + 1] + 0.114 * image.pixels[i + 2]);
        a += opacity;
        n++;
      }
    }
    luminance[y * WIDTH + x] = a > 0 ? l / a / 255 : 0;
    alpha[y * WIDTH + x] = a / n;
  }
}

/** Mean over the visible neighbourhood, used to bring out local contrast (eyes, mouth, lapels). */
function blur(source, radius) {
  const pass = (values, weights, horizontal) => {
    const out = new Float32Array(values.length);
    const outWeights = new Float32Array(values.length);
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        let sum = 0;
        let weight = 0;
        for (let d = -radius; d <= radius; d++) {
          const nx = horizontal ? x + d : x;
          const ny = horizontal ? y : y + d;
          if (nx < 0 || ny < 0 || nx >= WIDTH || ny >= HEIGHT) continue;
          const i = ny * WIDTH + nx;
          sum += values[i] * weights[i];
          weight += weights[i];
        }
        const i = y * WIDTH + x;
        out[i] = weight > 0 ? sum / weight : 0;
        outWeights[i] = weight / (2 * radius + 1);
      }
    }
    return [out, outWeights];
  };
  const [horizontal, weights] = pass(source, alpha, true);
  return pass(horizontal, weights, false)[0];
}

const local = blur(luminance, 26);
const fine = blur(luminance, 4);
const tone = new Float32Array(WIDTH * HEIGHT);
const density = new Float32Array(WIDTH * HEIGHT);
for (let i = 0; i < tone.length; i++) {
  if (alpha[i] < 0.5) continue;
  const contrast = (luminance[i] - local[i]) * 0.55 + (luminance[i] - fine[i]) * 2.2;
  tone[i] = Math.min(1, Math.max(0, Math.pow(luminance[i], 0.85) + contrast));
  // Highlights are capped, otherwise the white collar swallows the particles the face needs.
  density[i] = 0.05 + Math.pow(Math.min(tone[i], 0.82), 1.7);
}

const points = stipple({ density, width: WIDTH, height: HEIGHT, count: COUNT, iterations: 40, seed: 7 });

// Three tonal layers: brighter areas also get brighter dots, which keeps the face readable.
const layers = [[], [], []];
for (const [x, y] of points) {
  const t = tone[Math.min(HEIGHT - 1, Math.floor(y)) * WIDTH + Math.min(WIDTH - 1, Math.floor(x))];
  const toOutput = (value) => Math.round(((value * OUTPUT_WIDTH) / WIDTH) * 10) / 10;
  layers[t > 0.66 ? 2 : t > 0.38 ? 1 : 0].push([toOutput(x), toOutput(y)]);
}

await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify({ width: OUTPUT_WIDTH, height: Math.round((HEIGHT * OUTPUT_WIDTH) / WIDTH), layers }));
console.log(`${output}: ${points.length} points, layers ${layers.map((l) => l.length).join("/")}`);
