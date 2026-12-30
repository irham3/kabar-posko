// Draws the hub's map, an invented flooded district, into sites/shared/map.svg.
//
// Usage: node scripts/draw-map.mjs
//
// The numbers come from a fixed seed, so the same code always draws the same district.
import { writeFile } from "node:fs/promises";
import { DISTRICT } from "../sites/shared/js/district.js";

const { width: WIDTH, height: HEIGHT } = DISTRICT;
// No house stands under the pin of a shelter that exists.
const PIN_SPOTS = DISTRICT.spots.slice(0, 3);
const RIVER = [[1190, -40], [1090, 130], [1000, 300], [1060, 470], [1165, 610], [1110, 790], [985, 930], [1010, 1120], [1100, 1340]];
const MAIN_ROADS = [
  [[-40, 720], [350, 660], [780, 690], [1110, 672], [1450, 700], [1780, 660], [2140, 720]],
  [[-40, 270], [420, 330], [800, 270], [1040, 262], [1320, 340], [1700, 290], [2140, 360]],
  [[620, -40], [655, 290], [600, 680], [690, 1000], [640, 1340]],
  [[1420, -40], [1385, 340], [1478, 700], [1405, 1010], [1450, 1340]],
];
const CELL = 20;

let seed = 7;
function random() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
const between = (low, high) => low + random() * (high - low);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const point = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** A smooth curve through the points (Catmull-Rom), as many close points. */
function curve(points) {
  const at = index => points[Math.max(0, Math.min(points.length - 1, index))];
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const steps = Math.ceil(distance(b, c) / 8);
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      out.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  return [...out, points.at(-1)];
}

/** SVG path data through every third point, or every nth. */
function pathOf(points, every = 3) {
  return `M${points.filter((_, i) => i % every === 0 || i === points.length - 1).map(([x, y]) => point(x, y)).join("L")}`;
}
const pathsOf = lines => lines.map(line => pathOf(line)).join("");

const river = curve(RIVER);
const riverMarks = river.filter((_, i) => i % 3 === 0);
const toRiver = (x, y) => Math.min(...riverMarks.map(mark => distance(mark, [x, y])));

/** One edge of the flood: the river pushed sideways by a width that wavers. */
function shore(side) {
  return river.map(([x, y], i) => {
    const next = river[Math.min(i + 1, river.length - 1)];
    const last = river[Math.max(i - 1, 0)];
    const length = distance(next, last) || 1;
    const width = 118 + 34 * Math.sin(i / 17 + side) + 20 * Math.sin(i / 6.3 + side * 3) + 26 * Math.sin(i / 41);
    return [x - side * (next[1] - last[1]) / length * width, y + side * (next[0] - last[0]) / length * width];
  });
}

/** Lanes between the crossings of a loose grid, none of them across the river. */
function drawLanes() {
  const noise = value => value - Math.floor(value) - 0.5;
  const crossing = (i, j) => [
    i * 130 + noise(Math.sin(i * 127.1 + j * 311.7) * 43758.5) * 62,
    j * 128 + noise(Math.sin(i * 269.5 + j * 183.3) * 24634.6) * 58,
  ];
  const lanes = [];
  for (let i = 0; i < 17; i++) {
    for (let j = 0; j < 11; j++) {
      const from = crossing(i, j);
      if (toRiver(...from) < 70) {
        continue;
      }
      for (const to of [crossing(i + 1, j), crossing(i, j + 1)]) {
        if (random() < 0.74 && toRiver(...to) > 70) {
          const middle = [(from[0] + to[0]) / 2 + between(-18, 18), (from[1] + to[1]) / 2 + between(-18, 18)];
          lanes.push(curve([from, middle, to]));
        }
      }
    }
  }
  return lanes;
}

// What stands where, in cells, so houses and fields do not overlap.
const taken = new Map();
const cellOf = (x, y) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
function take(x, y, radius) {
  const cell = cellOf(x, y);
  taken.set(cell, [...(taken.get(cell) ?? []), [x, y, radius]]);
}
function isFree(x, y, radius) {
  for (const dx of [-CELL, 0, CELL]) {
    for (const dy of [-CELL, 0, CELL]) {
      if ((taken.get(cellOf(x + dx, y + dy)) ?? []).some(other => distance(other, [x, y]) < other[2] + radius)) {
        return false;
      }
    }
  }
  return true;
}

/** Houses along both sides of a road, split into dry ones and ones in the water. */
function drawHouses(road, isMain, houses) {
  for (let i = 2; i < road.length - 2; i++) {
    for (const side of [-1, 1]) {
      if (random() > 0.62) {
        continue;
      }
      const angle = Math.atan2(road[i + 1][1] - road[i - 1][1], road[i + 1][0] - road[i - 1][0]);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const [w, h] = [between(4, 8), between(4, 7)];
      const gap = (isMain ? 13 : 7) + h;
      const x = road[i][0] - sin * gap * side;
      const y = road[i][1] + cos * gap * side;
      const radius = Math.max(w, h);
      const water = toRiver(x, y);
      if (water < 40 || !isFree(x, y, radius * 0.95) || PIN_SPOTS.some(spot => distance(spot, [x, y]) < 26)) {
        continue;
      }
      take(x, y, radius);
      const corners = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => point(x + u * cos - v * sin, y + u * sin + v * cos));
      houses[water < 125 ? "wet" : "dry"] += `M${corners.join("L")}Z`;
    }
  }
}

/** Rice fields, drawn as short parallel lines, in the space that is left. */
function drawFields() {
  let fields = "";
  for (let i = 0; i < 260; i++) {
    const [x, y, size] = [between(0, WIDTH), between(0, HEIGHT), between(14, 26)];
    if (toRiver(x, y) < 160 || !isFree(x, y, size * 0.8)) {
      continue;
    }
    take(x, y, size);
    const angle = between(-0.4, 0.4);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    for (let row = -size; row <= size; row += 5) {
      fields += `M${point(x - size * cos - row * sin, y - size * sin + row * cos)}L${point(x + size * cos - row * sin, y + size * sin + row * cos)}`;
    }
  }
  return fields;
}

const mainRoads = MAIN_ROADS.map(curve);
const lanes = drawLanes();
mainRoads.flat().forEach(([x, y]) => take(x, y, 11));
lanes.flat().forEach(([x, y]) => take(x, y, 5));
const houses = { dry: "", wet: "" };
mainRoads.forEach(road => drawHouses(road, true, houses));
lanes.forEach(road => drawHouses(road, false, houses));
const fields = drawFields();
const flood = `${pathOf([...shore(1), ...shore(-1).reverse()], 4)}Z`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}"><rect width="${WIDTH}" height="${HEIGHT}" fill="#eceeec"/><path d="${fields}" stroke="#d5dbd3" stroke-width="1.500" fill="none"/>
<path d="${flood}" fill="#cfdde3" stroke="#cfdde3" stroke-width="30" stroke-linejoin="round"/><path d="${pathOf(river)}" stroke="#a9c1cc" stroke-width="54" fill="none" stroke-linejoin="round"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${pathsOf(lanes)}" stroke="#fff" stroke-width="6"/><path d="${pathsOf(mainRoads)}" stroke="#d3d7d5" stroke-width="20"/><path d="${pathsOf(mainRoads)}" stroke="#fff" stroke-width="16"/></g>
<path d="${houses.dry}" fill="#d6dad7"/><path d="${houses.wet}" fill="#b4c8d1"/></svg>
`;
await writeFile(new URL("../sites/shared/map.svg", import.meta.url), svg);
