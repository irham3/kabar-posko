// The flood valley the hub's map is built on: a relief model cut from stacked card, like a
// command-post maquette. Pure functions, so the shape is the same on every visit.

/** Width and depth of the model, in scene units. */
export const SIZE = { width: 18, depth: 13 };

/** Height of one card layer. */
export const STEP = 0.2;

/** Water level: the valley floor below this is flooded. */
export const WATER = STEP * 1.45;

/** Card colours from the valley floor to the ridge. */
export const LAYERS = ["#8d9a86", "#a9b08f", "#bfbd95", "#cfc59b", "#d9cda6", "#e2d8b8", "#ebe3ca", "#f2ecd9"];

/** A repeatable pseudo-random number in 0..1 for a grid point. */
function hash(x, z) {
  const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Smooth value noise. */
function noise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const top = hash(xi, zi) * (1 - u) + hash(xi + 1, zi) * u;
  const bottom = hash(xi, zi + 1) * (1 - u) + hash(xi + 1, zi + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Where the river runs at a given depth. */
export function riverX(z) {
  return Math.sin(z * 0.45) * 2.1 + Math.sin(z * 1.1) * 0.5 - 0.6;
}

/** The smooth ground height before it is cut into layers. */
export function ground(x, z) {
  const fromRiver = Math.abs(x - riverX(z));
  const bank = Math.min(1, Math.max(0, (fromRiver - 0.5) / 4.2));
  const rough = noise(x * 0.45 + 9, z * 0.45 + 4) * 0.75 + noise(x * 1.3, z * 1.3) * 0.25;
  return bank * 1.05 + rough * bank * 0.85 + rough * 0.12;
}

/** The height of the card layer at a point. */
export function height(x, z) {
  return Math.floor(ground(x, z) / STEP) * STEP + STEP;
}

/**
 * The part of a polygon on one side of a level.
 *
 * :param polygon: Corners as [x, z, ground height].
 * :param level: The ground height to cut at.
 * :param above: True to keep the part at or above the level.
 * :return: The kept corners, with the cut points added.
 */
export function clip(polygon, level, above) {
  const kept = [];
  polygon.forEach((from, index) => {
    const to = polygon[(index + 1) % polygon.length];
    const fromInside = above ? from[2] >= level : from[2] < level;
    const toInside = above ? to[2] >= level : to[2] < level;
    if (fromInside) {
      kept.push(from);
    }
    if (fromInside !== toInside) {
      const t = (level - from[2]) / (to[2] - from[2]);
      kept.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, level, true]);
    }
  });
  return kept;
}
