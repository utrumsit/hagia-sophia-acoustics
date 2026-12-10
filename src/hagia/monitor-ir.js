/**
 * Stereo impulse response for listening.
 *
 * The tracer's buffers are the reflections. The organ plays the direct
 * sound on its own delay, at directGain * sqrt(energy) into the panner.
 * A monitor has one convolver, so the direct arrival is written into the
 * stereo buffer at that same level. Yaw 0 faces east. The up channel is
 * unused, matching decodeFoaToStereo.
 *
 * The whole buffer is then scaled so a full-level noise sits at a
 * comfortable loudness. The direct-to-reverberant balance is unchanged.
 */

import { decodeFoaToStereo, REVERB_POWER_PER_ENERGY } from '../raycaster.js';

const BIN_SEC = 0.002;
const STEADY_RMS = 0.55;

export function stereoMonitorFromTrace(result, { sourcePos, listenerPos, yawRad = 0 } = {}) {
  const { left, right } = decodeFoaToStereo(result.zoneFoaIRs[0], yawRad);
  const sampleRate = result.sampleRate;
  const directT = result.directTimes[0];
  const idx = Math.min(left.length - 1, Math.max(0, Math.round(directT * sampleRate)));
  const bands = result.bandEnergies.direct[0];
  const eMid = 0.5 * (bands[2] + bands[3]);
  const binSamples = BIN_SEC * sampleRate;
  const directGain = (result.outputGain || 1) * Math.sqrt(2 * binSamples * REVERB_POWER_PER_ENERGY);
  const amp = directGain * Math.sqrt(Math.max(0, eMid));
  const az = azimuthLeftOfEast(sourcePos, listenerPos);
  const clamped = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, az));
  const gL = Math.cos(Math.PI / 4 - clamped / 2);
  const gR = Math.sin(Math.PI / 4 - clamped / 2);
  left[idx] += amp * gL;
  right[idx] += amp * gR;

  let sumL = 0;
  let sumR = 0;
  let peak = 0;
  for (let i = 0; i < left.length; i++) {
    sumL += left[i] * left[i];
    sumR += right[i] * right[i];
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > peak) peak = a;
  }
  const steady = Math.sqrt(Math.max(sumL, sumR));
  let makeup = steady > 1e-18 ? STEADY_RMS / steady : 1;
  if (peak * makeup > 0.9) makeup = 0.9 / peak;
  if (makeup !== 1) {
    for (let i = 0; i < left.length; i++) {
      left[i] *= makeup;
      right[i] *= makeup;
    }
  }
  return { left, right, directMs: directT * 1000, makeup, directSample: idx };
}

/** Radians, positive when the source is to the north (the left ear, facing east). */
export function azimuthLeftOfEast(sourcePos, listenerPos) {
  const north = sourcePos[0] - listenerPos[0];
  const east = sourcePos[2] - listenerPos[2];
  return Math.atan2(north, east);
}
