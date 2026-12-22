// Weighted stippling (Secord 2002): spreads points so their local density follows a density map.
// Deterministic on purpose: the same input always yields the same SVG, so CI commits stay quiet.

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draws `count` points from a density map by inverting its cumulative sum. */
function sample(density, width, count, random) {
  const cumulative = new Float64Array(density.length);
  let total = 0;
  for (let i = 0; i < density.length; i++) cumulative[i] = total += density[i];
  if (total === 0) throw new Error("Empty density map: nothing to stipple");
  return Array.from({ length: count }, () => {
    const target = random() * total;
    let lo = 0;
    let hi = density.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return [(lo % width) + random(), Math.floor(lo / width) + random()];
  });
}

/** Lloyd relaxation: each point moves to the weighted centroid of its Voronoi cell. */
export function stipple({ density, width, height, count, iterations = 30, seed = 1 }) {
  let points = sample(density, width, count, rng(seed));
  const bucket = Math.max(2, Math.sqrt((width * height) / count));
  const cols = Math.ceil(width / bucket) + 1;
  const rows = Math.ceil(height / bucket) + 1;

  for (let step = 0; step < iterations; step++) {
    const grid = Array.from({ length: cols * rows }, () => []);
    points.forEach(([x, y], i) => {
      const cx = Math.min(cols - 1, Math.max(0, Math.floor(x / bucket)));
      const cy = Math.min(rows - 1, Math.max(0, Math.floor(y / bucket)));
      grid[cy * cols + cx].push(i);
    });

    const sumX = new Float64Array(count);
    const sumY = new Float64Array(count);
    const mass = new Float64Array(count);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const weight = density[y * width + x];
        if (weight <= 0) continue;
        const cx = Math.floor(x / bucket);
        const cy = Math.floor(y / bucket);
        let best = -1;
        let bestDistance = Infinity;
        // Widen the search ring by ring; stop once no closer point can exist further out.
        for (let ring = 0; ring < Math.max(cols, rows); ring++) {
          if (best >= 0 && (ring - 1) * bucket > Math.sqrt(bestDistance)) break;
          for (let gy = cy - ring; gy <= cy + ring; gy++) {
            if (gy < 0 || gy >= rows) continue;
            const edge = gy === cy - ring || gy === cy + ring;
            for (let gx = cx - ring; gx <= cx + ring; gx += edge ? 1 : Math.max(1, 2 * ring)) {
              if (gx < 0 || gx >= cols) continue;
              for (const i of grid[gy * cols + gx]) {
                const d = (points[i][0] - x - 0.5) ** 2 + (points[i][1] - y - 0.5) ** 2;
                if (d < bestDistance) {
                  bestDistance = d;
                  best = i;
                }
              }
            }
          }
        }
        sumX[best] += (x + 0.5) * weight;
        sumY[best] += (y + 0.5) * weight;
        mass[best] += weight;
      }
    }
    points = points.map((p, i) => (mass[i] > 0 ? [sumX[i] / mass[i], sumY[i] / mass[i]] : p));
  }
  return points;
}
