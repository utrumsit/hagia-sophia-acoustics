/**
 * One untuned T30 from the ambo to the centre of the nave.
 * The fitter uses −5 dB to −35 dB and extrapolates to 60 dB, which is the
 * usual T30. The histogram has to be long enough to reach −35 dB; a
 * one-second trace must not be quoted.
 *
 *   node tools/hagia_t30.mjs
 */

import { buildHagiaSophia } from '../src/hagia/geometry.js';
import { raycastCathedralReverb } from '../src/raycaster.js';

const church = buildHagiaSophia({
  occupancy: 0,
  carpet: false,
  listener: { east: 0, north: 0, up: 1.2 },
  sources: [{ id: 'ambo', east: 7, north: 0, up: 1.5 }],
});

const numRays = Number(process.env.RAYS || 6000);
const maxDuration = Number(process.env.SECONDS || 16);
const t0 = Date.now();
const result = raycastCathedralReverb(church, {
  emission: 'omni',
  keepAbsoluteTime: true,
  preserveLevel: true,
  numRays,
  maxBounces: 400,
  maxDuration,
  irSeconds: maxDuration,
  seed: 1337,
});
const seconds = (Date.now() - t0) / 1000;

console.log(`ambo → nave_center, empty, no carpet, ${numRays} rays, ${maxDuration} s, ${seconds.toFixed(1)} s compute`);
console.log(`direct sound ${Math.round(result.directTimes[0] * 1000)} ms, listener hits ${result.metrics.totalHitsAtListener}, bounces ${result.metrics.totalBounces}`);
console.log('T30 (s), from the −5 to −35 dB fit. Not tuned.');
for (const band of result.metrics.bandRt60) {
  console.log(`  ${String(band.freq).padStart(5)} Hz  ${band.rt60.toFixed(2)}`);
}
