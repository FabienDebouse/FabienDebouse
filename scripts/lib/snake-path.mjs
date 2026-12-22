// Plans the snake: a closed walk on the calendar that eats every active day without biting itself.
const MOVES = [
  [1, 0],
  [0, 1],
  [0, -1],
  [-1, 0],
];
const ROWS = 7;

/** Breadth-first search to the nearest cell matching `goal`; the grid has a one-cell free border. */
function route(body, columns, goal) {
  const key = (x, y) => (y + 2) * (columns + 4) + x + 2;
  const [startX, startY] = body[0];
  // A body cell is only an obstacle until the tail has moved past it.
  const freeAt = new Map(body.map(([x, y], i) => [key(x, y), body.length - i]));
  const seen = new Set([key(startX, startY)]);
  let frontier = [{ x: startX, y: startY, parent: null }];
  for (let step = 1; frontier.length > 0; step++) {
    const next = [];
    for (const node of frontier) {
      for (const [dx, dy] of MOVES) {
        const x = node.x + dx;
        const y = node.y + dy;
        const id = key(x, y);
        if (x < -1 || y < -1 || x > columns || y > ROWS || seen.has(id)) continue;
        if ((freeAt.get(id) ?? 0) > step) continue;
        seen.add(id);
        const reached = { x, y, parent: node };
        if (goal(x, y)) {
          const path = [];
          for (let n = reached; n.parent; n = n.parent) path.unshift([n.x, n.y]);
          return path;
        }
        next.push(reached);
      }
    }
    frontier = next;
  }
  throw new Error("Snake is stuck: no route to the next cell");
}

/** `cells`: [{ x, y, count }]. Returns the walked path and the step at which each cell is eaten. */
export function planSnake(cells, columns, length) {
  // Resting pose: lying on the top border, head to the right.
  const home = Array.from({ length }, (_, i) => [length - 2 - i, -1]);
  const left = new Set(cells.filter(({ count }) => count > 0).map(({ x, y }) => `${x},${y}`));
  const eaten = new Map();
  const path = [home[0]];
  let body = home;
  const follow = (steps) => {
    for (const cell of steps) {
      body = [cell, ...body.slice(0, -1)];
      path.push(cell);
      if (left.delete(cell.join())) eaten.set(cell.join(), path.length - 1);
    }
  };
  while (left.size > 0) follow(route(body, columns, (x, y) => left.has(`${x},${y}`)));
  // Climb the left border back to the resting pose, so the loop has no visible cut.
  follow(route(body, columns, (x, y) => x === -1 && y === 2));
  follow([[-1, 1], [-1, 0], ...home.toReversed()]);
  return { path, eaten };
}
