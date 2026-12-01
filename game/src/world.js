// EMBERFALL — the island. Generates trees, rocks, berry bushes, ponds and
// flowers from a seed, and tracks every gatherable node with its hit points.
import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  WORLD_TREES,
  WORLD_ROCKS,
  WORLD_BUSHES,
  WORLD_FLOWERS,
  WORLD_POND_COUNT,
  TREE_HITS,
  ROCK_HITS,
} from './config.js';
import { mulberry32, randomInRange, randomInt, pickRandom } from './random.js';

const TREE_KINDS = ['oak', 'pine', 'oak', 'pine', 'birch'];

export function createWorld(seed) {
  const random = mulberry32(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    ponds: [],
    stumps: [],
  };

  for (let i = 0; i < WORLD_POND_COUNT; i++) {
    world.ponds.push({
      x: randomInRange(random, 300, WORLD_WIDTH - 300),
      y: randomInRange(random, 300, WORLD_HEIGHT - 300),
      radius: randomInRange(random, 110, 170),
    });
  }

  const farFromPond = (x, y, margin) =>
    world.ponds.every((pond) => {
      const dx = x - pond.x;
      const dy = y - pond.y;
      return Math.hypot(dx, dy) > pond.radius + margin;
    });

  const scatter = (count, margin) => {
    for (let tries = 0; tries < count * 12; tries++) {
      const x = randomInRange(random, 70, WORLD_WIDTH - 70);
      const y = randomInRange(random, 70, WORLD_HEIGHT - 70);
      if (farFromPond(x, y, margin)) return { x, y };
    }
    return { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  };

  for (let i = 0; i < WORLD_TREES; i++) {
    const spot = scatter(1, 90);
    world.trees.push({
      id: `tree-${i}`,
      kind: pickRandom(random, TREE_KINDS),
      x: spot.x,
      y: spot.y,
      radius: randomInRange(random, 20, 28),
      hitsLeft: TREE_HITS,
      sway: random() * Math.PI * 2,
    });
  }
  for (let i = 0; i < WORLD_ROCKS; i++) {
    const spot = scatter(1, 70);
    world.rocks.push({
      id: `rock-${i}`,
      x: spot.x,
      y: spot.y,
      radius: randomInRange(random, 16, 26),
      hitsLeft: ROCK_HITS,
    });
  }
  for (let i = 0; i < WORLD_BUSHES; i++) {
    const spot = scatter(1, 60);
    world.bushes.push({
      id: `bush-${i}`,
      x: spot.x,
      y: spot.y,
      radius: randomInRange(random, 15, 20),
      berriesLeft: 1,
    });
  }
  for (let i = 0; i < WORLD_FLOWERS; i++) {
    const spot = scatter(1, 30);
    world.flowers.push({
      x: spot.x,
      y: spot.y,
      petal: pickRandom(random, ['#e58aa5', '#f2d06b', '#c9a7eb', '#f5f0e1']),
    });
  }
  return world;
}

// The nearest gatherable node within reach of a point, or null.
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestDistance = reach;
  const consider = (node, kind) => {
    const distance = Math.hypot(node.x - x, node.y - y) - node.radius;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = { node, kind };
    }
  };
  for (const tree of world.trees) consider(tree, 'tree');
  for (const rock of world.rocks) consider(rock, 'rock');
  for (const bush of world.bushes) {
    if (bush.berriesLeft > 0) consider(bush, 'bush');
  }
  return best;
}

export function removeNode(world, kind, node) {
  const list = kind === 'tree' ? world.trees : kind === 'rock' ? world.rocks : world.bushes;
  const index = list.indexOf(node);
  if (index >= 0) list.splice(index, 1);
  if (kind === 'tree') {
    world.stumps.push({ x: node.x, y: node.y, radius: node.radius * 0.55 });
  }
}

export function randomSpawnPoint(world, random) {
  for (let tries = 0; tries < 40; tries++) {
    const x = randomInRange(random, 120, WORLD_WIDTH - 120);
    const y = randomInRange(random, 120, WORLD_HEIGHT - 120);
    const clear =
      world.trees.every((t) => Math.hypot(t.x - x, t.y - y) > 90) &&
      world.rocks.every((r) => Math.hypot(r.x - x, r.y - y) > 80) &&
      world.ponds.every((p) => Math.hypot(p.x - x, p.y - y) > p.radius + 80);
    if (clear) return { x, y };
  }
  return { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
}

export function randomEdgePoint(random, margin) {
  const side = randomInt(random, 0, 3);
  if (side === 0) return { x: randomInRange(random, margin, WORLD_WIDTH - margin), y: margin };
  if (side === 1) return { x: randomInRange(random, margin, WORLD_WIDTH - margin), y: WORLD_HEIGHT - margin };
  if (side === 2) return { x: margin, y: randomInRange(random, margin, WORLD_HEIGHT - margin) };
  return { x: WORLD_WIDTH - margin, y: randomInRange(random, margin, WORLD_HEIGHT - margin) };
}
