// The shapes the portrait particles turn into: </>, the Rust gear, then the Hexonest logo.
import { rng, stipple } from "./stipple.mjs";

const segment = (ax, ay, bx, by, thickness) => (x, y) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy) <= thickness / 2;
};

const polygon = (vertices) => (x, y) => {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [xi, yi] = vertices[i];
    const [xj, yj] = vertices[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const union =
  (...shapes) =>
  (x, y) =>
    shapes.some((inside) => inside(x, y));

// All shapes are drawn around (0, 0) and fit in roughly 240 x 240.
const code = union(
  segment(-52, -66, -108, 0, 27),
  segment(-108, 0, -52, 66, 27),
  segment(20, -88, -20, 88, 27),
  segment(52, -66, 108, 0, 27),
  segment(108, 0, 52, 66, 27),
);

const TEETH = 16;
const rustGear = union(
  (x, y) => {
    const radius = Math.hypot(x, y);
    const turn = ((Math.atan2(y, x) / (2 * Math.PI)) * TEETH + TEETH) % 1;
    const tooth = Math.abs(turn - 0.5) * 2;
    return radius >= 80 && radius <= 98 + 18 * Math.max(0, tooth * 1.5 - 0.5);
  },
  segment(-26, -42, -26, 44, 19),
  segment(-26, -42, 14, -42, 19),
  segment(-26, 4, 14, 4, 19),
  (x, y) => x >= 14 && Math.abs(Math.hypot(x - 14, y + 19) - 23) <= 9.5,
  segment(4, 4, 34, 44, 19),
);

const LOGO = 0.7;
const logoPart = (vertices) => polygon(vertices.map(([x, y]) => [(x - 128) * LOGO, (y - 172) * LOGO]));
const hexonest = union(
  logoPart([[0, 80], [60, 106], [60, 238], [128, 281], [128, 344], [0, 265]]),
  logoPart([[128, 0], [256, 80], [256, 270], [197, 242], [197, 108], [128, 66]]),
  logoPart([[85, 155], [192, 155], [171, 189], [64, 189]]),
);

function fill(inside, { width, height, count, seed }) {
  const density = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      density[y * width + x] = inside(x + 0.5 - width / 2, y + 0.5 - height / 2) ? 1 : 0;
    }
  }
  // Few iterations: the grain should stay organic, not turn into a honeycomb.
  return stipple({ density, width, height, count, iterations: 3, seed });
}

/** Reorders `to` so that each particle has a short way to go from `from` (random pair swaps). */
function match(from, to, seed) {
  const random = rng(seed);
  const result = [...to];
  const cost = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  for (let n = 0; n < from.length * 400; n++) {
    const i = Math.floor(random() * from.length);
    const j = Math.floor(random() * from.length);
    const kept = cost(from[i], result[i]) + cost(from[j], result[j]);
    const swapped = cost(from[i], result[j]) + cost(from[j], result[i]);
    if (swapped < kept) [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Returns the successive positions of the morphing particles, starting on the portrait. */
export function morphStages({ width, height, layers }, count) {
  const random = rng(3);
  const start = layers
    .flat()
    .map((point) => [random(), point])
    .sort((a, b) => a[0] - b[0])
    .slice(0, count)
    .map(([, point]) => point);
  const stages = [start];
  [code, rustGear, hexonest].forEach((shape, i) => {
    const target = fill(shape, { width, height, count, seed: 11 + i });
    stages.push(match(stages.at(-1), target, 21 + i));
  });
  return stages;
}
