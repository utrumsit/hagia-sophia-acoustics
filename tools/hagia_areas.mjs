import { buildHagiaSophia } from '../src/hagia/geometry.js';
import { HAGIA_MATERIALS } from '../src/hagia/materials.js';

const church = buildHagiaSophia();
const byMat = {};
const byGroup = {};
for (const tri of church.triangles) {
  byMat[tri.matKey] = (byMat[tri.matKey] || 0) + tri.area;
  byGroup[tri.group] = (byGroup[tri.group] || 0) + tri.area;
}
const lines = (obj) =>
  Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .map(([key, area]) => `  ${key.padEnd(22)} ${Math.round(area).toLocaleString('en-US')}`)
    .join('\n');
console.log('By material, m²');
console.log(lines(byMat));
console.log('By group, m²');
console.log(lines(byGroup));
const bands = [125, 250, 500, 1000, 2000, 4000];
for (let b = 0; b < bands.length; b++) {
  let absorption = 0;
  let area = 0;
  for (const [key, squareMetres] of Object.entries(byMat)) {
    absorption += squareMetres * HAGIA_MATERIALS[key].absorption[b];
    area += squareMetres;
  }
  console.log(
    `${String(bands[b]).padStart(5)} Hz  mean α ${ (absorption / area).toFixed(3) }  sabins ${Math.round(absorption)}`,
  );
}
