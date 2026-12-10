import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildHagiaSophia, WINDOW_SCHEDULE } from '../src/hagia/geometry.js';
import {
  derivedDimensions,
  volumeLedger,
  liturgicalToEngine,
  MEASURED,
} from '../src/hagia/dimensions.js';
import { HAGIA_MATERIALS } from '../src/hagia/materials.js';
import { azimuthLeftOfEast, stereoMonitorFromTrace } from '../src/hagia/monitor-ir.js';
import { encodeStereoWav } from '../src/hagia/wav-file.js';
import { REVERB_POWER_PER_ENERGY } from '../src/raycaster.js';

function rayHits(origin, dir, tri) {
  const e1 = tri.e1;
  const e2 = tri.e2;
  const px = dir[1] * e2[2] - dir[2] * e2[1];
  const py = dir[2] * e2[0] - dir[0] * e2[2];
  const pz = dir[0] * e2[1] - dir[1] * e2[0];
  const det = e1[0] * px + e1[1] * py + e1[2] * pz;
  if (Math.abs(det) < 1e-12) return false;
  const inv = 1 / det;
  const sx = origin[0] - tri.v0[0];
  const sy = origin[1] - tri.v0[1];
  const sz = origin[2] - tri.v0[2];
  const u = (sx * px + sy * py + sz * pz) * inv;
  if (u < -1e-4 || u > 1.0001) return false;
  const qx = sy * e1[2] - sz * e1[1];
  const qy = sz * e1[0] - sx * e1[2];
  const qz = sx * e1[1] - sy * e1[0];
  const v = (dir[0] * qx + dir[1] * qy + dir[2] * qz) * inv;
  if (v < -1e-4 || u + v > 1.0001) return false;
  const t = (e2[0] * qx + e2[1] * qy + e2[2] * qz) * inv;
  return t > 1e-3 && t < 500;
}

function sphereDirs(n) {
  const dirs = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * i + 1) / n;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const t = ga * i;
    dirs.push([Math.cos(t) * r, y, Math.sin(t) * r]);
  }
  return dirs;
}

function escapesFrom(triangles, origin, dirs) {
  const leaked = [];
  for (const dir of dirs) {
    let hit = false;
    for (const tri of triangles) {
      if (rayHits(origin, dir, tri)) {
        hit = true;
        break;
      }
    }
    if (!hit) leaked.push(dir);
  }
  return leaked;
}

test('measured plan dimensions are the survey figures, unchanged', () => {
  assert.equal(MEASURED.naosLength, 73.5);
  assert.equal(MEASURED.naosWidth, 69.5);
  assert.equal(MEASURED.domeDiameterA, 31.25);
  assert.equal(MEASURED.domeDiameterB, 32.8);
  assert.equal(MEASURED.crown, 55);
});

test('hemisphere choice puts the crown on the measured 55 m', () => {
  const d = derivedDimensions();
  assert.equal(d.archSpring, 23);
  assert.equal(d.domeSpring, 39);
  assert.equal(d.archSpring + d.hemisphereRise + d.hemisphereRise, d.crown);
});

test('volume is the sum of the parts, not a published target', () => {
  const ledger = volumeLedger();
  const naos = ledger.centralLower + ledger.bayUpper + ledger.twoSemidomes + ledger.dome + ledger.aisles;
  const total = naos + ledger.narthex + ledger.apseLower + ledger.apseCap;
  assert.ok(Math.abs(ledger.naos - naos) < 1e-6);
  assert.ok(Math.abs(ledger.total - total) < 1e-6);
  assert.ok(ledger.total > ledger.naos);
  // Weitze's 255800 is a different enclosure. Do not drift toward it.
  assert.ok(Math.abs(ledger.total - 255800) > 50000);
  assert.ok(ledger.aisles > 0);
  assert.ok(ledger.narthex > 0);
  assert.ok(ledger.apseLower > 0);
});

test('liturgical east/north/up becomes engine north/up/east', () => {
  assert.deepEqual(liturgicalToEngine(7, 3.5, 1.5), [3.5, 1.5, 7]);
});

test('every surface uses a named material, and the window counts are the schedule', () => {
  const church = buildHagiaSophia();
  for (const tri of church.triangles) {
    assert.ok(HAGIA_MATERIALS[tri.matKey], `missing material ${tri.matKey} on ${tri.group}`);
  }
  const glassByGroup = {};
  for (const tri of church.triangles) {
    if (tri.matKey !== 'glass') continue;
    glassByGroup[tri.group] = (glassByGroup[tri.group] || 0) + 1;
  }
  // Each window is one quad, two triangles.
  assert.equal(glassByGroup['window-dome'], 40 * 2);
  assert.equal(glassByGroup['window-tympanum'], 16 * 2);
  assert.equal(glassByGroup['window-aisle'], 48 * 2);
  assert.equal(glassByGroup['window-semidome'], 12 * 2);
  assert.equal(glassByGroup['window-apse'], 3 * 2);
  const scheduled = Object.fromEntries(WINDOW_SCHEDULE.map((row) => [row.id, row.count]));
  assert.equal(scheduled.dome_base, 40);
  assert.equal(scheduled.tympanum_north + scheduled.tympanum_south, 16);
});

test('empty church has no congregation surface', () => {
  const empty = buildHagiaSophia({ occupancy: 0 });
  assert.equal(empty.triangles.some((t) => t.matKey === 'congregation'), false);
  const full = buildHagiaSophia({ occupancy: 1 });
  assert.equal(full.triangles.some((t) => t.matKey === 'congregation'), true);
  const carpet = buildHagiaSophia({ carpet: true });
  assert.equal(carpet.triangles.some((t) => t.matKey === 'carpet_ottoman'), true);
});

test('the shell has no hole a ray can escape through', () => {
  const church = buildHagiaSophia();
  const dirs = sphereDirs(160);
  const origins = [
    ['nave', [0, 1.5, 0]],
    ['upper bay', [0, 30, 0]],
    ['dome', [0, 48, 0]],
    ['east semidome', [0, 30, 24]],
    ['west semidome', [0, 30, -24]],
    ['east shoulder', [0, 8, 34]],
    ['north aisle', [26, 2, 0]],
    ['north gallery', [26, 16, 0]],
    ['south aisle', [-26, 2, -8]],
    ['narthex', [0, 5, -40.5]],
    ['apse', [0, 6, 42]],
    ['apse cap', [0, 28, 42]],
  ];
  const failures = [];
  for (const [name, origin] of origins) {
    const leaked = escapesFrom(church.triangles, origin, dirs);
    if (leaked.length) {
      const sample = leaked.slice(0, 3).map((d) => d.map((n) => Number(n.toFixed(3))));
      failures.push(`${name} at ${origin.join(',')} leaked ${leaked.length}/${dirs.length}, e.g. ${JSON.stringify(sample)}`);
    }
  }
  assert.deepEqual(failures, []);
});

test('a voice due east is centred, and the direct arrival is in the monitor buffer', () => {
  assert.ok(Math.abs(azimuthLeftOfEast([0, 1.5, 7], [0, 1.2, 0])) < 1e-9);
  const n = 4800;
  const silent = () => [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  const eMid = 1e-4;
  const result = {
    sampleRate: 48000,
    outputGain: 1,
    directTimes: [0.02],
    zoneFoaIRs: [silent()],
    bandEnergies: { direct: [[0, 0, eMid, eMid, 0, 0]] },
  };
  const stereo = stereoMonitorFromTrace(result, {
    sourcePos: [0, 1.5, 7],
    listenerPos: [0, 1.2, 0],
  });
  const idx = Math.round(0.02 * 48000);
  assert.equal(stereo.directSample, idx);
  assert.ok(Math.abs(stereo.left[idx] - stereo.right[idx]) < 1e-9);
  assert.ok(stereo.left[idx] > 0);
  const binSamples = 0.002 * 48000;
  const amp = Math.sqrt(2 * binSamples * REVERB_POWER_PER_ENERGY) * Math.sqrt(eMid);
  const centred = amp * Math.cos(Math.PI / 4);
  assert.ok(Math.abs(stereo.left[idx] / stereo.makeup - centred) < 1e-6);
});

test('a captured stereo buffer becomes a 16-bit wav', () => {
  const wav = encodeStereoWav(
    [new Float32Array([0.5, -1])],
    [new Float32Array([0, 1])],
    48000,
  );
  assert.equal(String.fromCharCode(...wav.bytes.slice(0, 4)), 'RIFF');
  assert.equal(wav.frames, 2);
  assert.equal(wav.bytes.length, 44 + 8);
  const view = new DataView(wav.bytes.buffer, wav.bytes.byteOffset, wav.bytes.byteLength);
  assert.equal(view.getInt16(44, true), Math.round(0.5 * 32767));
  assert.equal(view.getInt16(46, true), 0);
  assert.equal(view.getInt16(48, true), -32768);
  assert.equal(view.getInt16(50, true), 32767);
  assert.equal(wav.peak, 1);
});
