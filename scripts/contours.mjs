// Draws the contour lines around one posko from the same ground as the hub's 3D map, as a
// static SVG for that posko's page header.
import { STEP, clip, ground } from "../sites/hub/js/terrain.js";

/** Where each posko stands on the model, in the order of the config. */
const SPOTS = { sukamaju: [-5.4, -1.4], alikhlas: [0.9, -3.9], cibening: [5.2, 0.2] };

/** The window of ground drawn, in scene units, and its grid. */
const VIEW = { width: 12, depth: 4, columns: 120, rows: 40, scale: 100 };

/**
 * The contour lines around a posko.
 *
 * @param id The posko's id.
 * @return An SVG document.
 */
export function contours(id) {
  const [cx, cz] = SPOTS[id] ?? [0, 0];
  const corner = (column, row) => {
    const x = cx + (column / VIEW.columns - 0.6) * VIEW.width;
    const z = cz + (row / VIEW.rows - 0.5) * VIEW.depth;
    return [x, z, ground(x, z)];
  };
  const point = ([x, z]) => `${((x - cx + 0.6 * VIEW.width) * VIEW.scale).toFixed(0)} ${((z - cz + 0.5 * VIEW.depth) * VIEW.scale).toFixed(0)}`;
  let path = "";
  for (let row = 0; row < VIEW.rows; row += 1) {
    for (let column = 0; column < VIEW.columns; column += 1) {
      const square = [corner(column, row), corner(column, row + 1), corner(column + 1, row + 1), corner(column + 1, row)];
      const heights = square.map(each => each[2]);
      for (let level = Math.ceil(Math.min(...heights) / STEP); level * STEP < Math.max(...heights); level += 1) {
        const cut = clip(square, level * STEP, true).filter(each => each[3]);
        if (cut.length === 2) {
          path += `M${point(cut[0])}L${point(cut[1])}`;
        }
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW.width * VIEW.scale} ${VIEW.depth * VIEW.scale}" preserveAspectRatio="xMidYMid slice"><path d="${path}" fill="none" stroke="#8a7a58" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/></svg>\n`;
}
