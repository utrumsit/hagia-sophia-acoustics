/**
 * Traces one voice in the Hagia Sophia shell and returns a stereo buffer.
 * The page stays responsive while this runs.
 */

import { buildHagiaSophia } from './geometry.js';
import { raycastCathedralReverb } from '../raycaster.js';
import { stereoMonitorFromTrace } from './monitor-ir.js';

self.onmessage = (event) => {
  const { id, sampleRate, source, listener, numRays, seconds } = event.data;
  try {
    const church = buildHagiaSophia({
      occupancy: 0,
      carpet: false,
      listener: { east: listener.east, north: listener.north, up: listener.up },
      sources: [{
        id: source.id,
        east: source.east,
        north: source.north,
        up: source.up,
      }],
    });
    const result = raycastCathedralReverb(church, {
      emission: 'omni',
      keepAbsoluteTime: true,
      preserveLevel: true,
      numRays,
      maxBounces: 400,
      maxDuration: seconds,
      irSeconds: seconds,
      sampleRate,
      seed: 1337,
    });
    const stereo = stereoMonitorFromTrace(result, {
      sourcePos: church.zones[0].pos,
      listenerPos: church.listener.pos,
    });
    self.postMessage({
      id,
      sampleRate: result.sampleRate,
      irSeconds: result.irDuration,
      directMs: stereo.directMs,
      bands: result.metrics.bandRt60,
      hits: result.metrics.totalHitsAtListener,
      computeMs: result.metrics.computeMs,
      left: stereo.left,
      right: stereo.right,
    }, [stereo.left.buffer, stereo.right.buffer]);
  } catch (err) {
    self.postMessage({ id, error: err && err.stack ? err.stack : String(err) });
  }
};
