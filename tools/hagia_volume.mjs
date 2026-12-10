/**
 * Print the enclosed volume of the Hagia Sophia shell.
 *   node tools/hagia_volume.mjs
 * The number is the sum of the parts in src/hagia/dimensions.js.
 * It is not fitted to a published volume.
 */

import { derivedDimensions, volumeLedger, PUBLISHED_VOLUMES } from '../src/hagia/dimensions.js';
import { buildHagiaSophia } from '../src/hagia/geometry.js';

const dims = derivedDimensions();
const ledger = volumeLedger(dims);
const church = buildHagiaSophia();
const round = (n) => Math.round(n);

console.log('Hagia Sophia shell');
console.log(`  plan (measured, excl. narthex and apse): ${dims.naosLength} m east-west × ${dims.naosWidth} m north-south`);
console.log(`  dome plan (measured): ${dims.domeEW} m east-west × ${dims.domeNS} m north-south (axis assignment estimated)`);
console.log(`  crown (measured): ${dims.crown} m; arch spring ${dims.archSpring} m; dome spring ${dims.domeSpring} m (estimated, hemispherical)`);
console.log(`  triangles: ${church.triangles.length}; surface area: ${round(church.totalArea)} m²`);
console.log('');
console.log('Enclosed air, m³');
for (const [key, value] of Object.entries(ledger)) {
  console.log(`  ${key.padEnd(16)} ${round(value).toLocaleString('en-US')}`);
}
console.log('');
console.log('Published figures, for comparison only');
for (const [key, row] of Object.entries(PUBLISHED_VOLUMES)) {
  console.log(`  ${String(row.m3).padStart(7)}  ${key}  ${row.cite}`);
}
console.log('');
console.log(`Naos only (no narthex, no apse): ${round(ledger.naos).toLocaleString('en-US')} m³.`);
console.log(`Sü Gül 2019 JASA Table I is ${PUBLISHED_VOLUMES.suGul2019JasaTableI.m3.toLocaleString('en-US')} m³,`);
console.log(`  difference ${round(ledger.naos - PUBLISHED_VOLUMES.suGul2019JasaTableI.m3).toLocaleString('en-US')} m³.`);
console.log(`Full shell, with the estimated narthex and apse: ${round(ledger.total).toLocaleString('en-US')} m³.`);
