/**
 * Web Worker running 3D Gothic Cathedral geometry & 5-zone FOA acoustic raycasting off the main thread.
 * Transfers all 20 Float32Array FOA Impulse Response buffers (5 zones x [W, X, Y, Z]) zero-copy.
 */
import { buildCathedralGeometry } from './cathedral-geometry.js';
import { raycastCathedralReverb } from './raycaster.js';

self.onmessage = (e) => {
  const { id, params, options } = e.data;
  try {
    const cathedral = buildCathedralGeometry(params);
    const result = raycastCathedralReverb(cathedral, options);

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
