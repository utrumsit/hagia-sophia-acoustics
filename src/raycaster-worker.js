/**
 * Web Worker running 3D Gothic Cathedral geometry & 5-zone FOA acoustic raycasting off the main thread.
 * Transfers all 20 Float32Array FOA Impulse Response buffers (5 zones x [W, X, Y, Z]) zero-copy.
 *
 * Message in: { id, params, options, referenceListener? }
 *
 * `referenceListener` ([x, y, z], the organ bench) is what makes the reverberation louder or
 * quieter from one listening position to the next. Left to itself the tracer scales every
 * impulse response to the same power (see Step 4 in raycaster.js), which is right for one
 * position and wrong for a listener who walks. With a reference, the building is traced from
 * that position once, the gain found there is kept for as long as the building stays the
 * same, and every other position is scaled by it. From the reference position the result is
 * exactly what it would be without one.
 *
 * What is brought into the building (`params.furnish`: carpet, tapestries, a congregation...)
 * is traced against the gain of the same building bare. The pipes are then as loud as they
 * were and the reverberation is weaker by what the furnishings take, as it would be; scaled
 * to its own power, a furnished building would only ring for a shorter time at the old level.
 */
import { buildCathedralGeometry } from './cathedral-geometry.js';
import { raycastCathedralReverb } from './raycaster.js';

// Gain found at the reference position, per building (and per tracer settings).
const referenceGains = new Map();
const MAX_REFERENCE_GAINS = 6;

function buildingKey(params, options, referenceListener) {
  const { listenerX, listenerY, listenerZ, listenerYaw, furnish, ...building } = params;
  return JSON.stringify([building, options, referenceListener]);
}

function isFurnished(params) {
  return Boolean(params.furnish) && Object.values(params.furnish).some(Boolean);
}

function samePlace(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.005;
}

function trace(params, options, referenceListener) {
  const cathedral = buildCathedralGeometry(params);
  if (!Array.isArray(referenceListener) || referenceListener.length !== 3) {
    return raycastCathedralReverb(cathedral, options);
  }

  const key = buildingKey(params, options, referenceListener);
  let gain = referenceGains.get(key);
  if (gain === undefined) {
    const atReference = buildCathedralGeometry({
      ...params,
      furnish: undefined,
      listenerX: referenceListener[0],
      listenerY: referenceListener[1],
      listenerZ: referenceListener[2],
    });
    const referenceResult = raycastCathedralReverb(atReference, options);
    gain = referenceResult.outputGain;
    if (referenceGains.size >= MAX_REFERENCE_GAINS) referenceGains.delete(referenceGains.keys().next().value);
    referenceGains.set(key, gain);
    // Asked for the reference position itself (the app starts there): this is the answer.
    if (!isFurnished(params) && samePlace(atReference.listener.pos, cathedral.listener.pos)) return referenceResult;
  }
  return raycastCathedralReverb(cathedral, { ...options, outputGain: gain });
}

self.onmessage = (e) => {
  const { id, params, options, referenceListener } = e.data;
  try {
    const result = trace(params, options, referenceListener);

    // Zero-copy transfer of all 20 Float32Array buffers (5 zones x 4 FOA channels)
    const transferables = [];
    for (let z = 0; z < result.zoneFoaIRs.length; z++) {
      const foa = result.zoneFoaIRs[z];
      for (let c = 0; c < foa.length; c++) {
        transferables.push(foa[c].buffer);
      }
    }

    self.postMessage(
      {
        id,
        ok: true,
        result: {
          sampleRate: result.sampleRate,
          irDuration: result.irDuration,
          irSamples: result.irSamples,
          zoneFoaIRs: result.zoneFoaIRs,
          zones: result.zones,
          consolePos: result.consolePos,
          listenerPos: result.listenerPos,
          bounds: result.bounds,
          directDelayMs: result.directDelayMs,
          outputGain: result.outputGain,
          directGain: result.directGain,
          directOcclusion: result.directOcclusion,
          directTrebleDb: result.directTrebleDb,
          bandEnergies: result.bandEnergies,
          visualRays: result.visualRays,
          listenerArrivals: result.listenerArrivals,
          metrics: result.metrics,
          edcGraph: result.edcGraph,
        },
      },
      transferables
    );
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err?.message || String(err),
    });
  }
};
