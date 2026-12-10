/**
 * Stereo 16-bit PCM wav. Chunks are matching Float32 blocks from the
 * audio thread, one left and one right, already at the loudness the
 * listener heard.
 */

export function encodeStereoWav(leftChunks, rightChunks, sampleRate) {
  let frames = 0;
  for (let c = 0; c < leftChunks.length; c++) frames += leftChunks[c].length;
  const buffer = new ArrayBuffer(44 + frames * 4);
  const view = new DataView(buffer);
  const writeStr = (offset, text) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, buffer.byteLength - 8, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, frames * 4, true);

  let offset = 44;
  let peak = 0;
  for (let c = 0; c < leftChunks.length; c++) {
    const left = leftChunks[c];
    const right = rightChunks[c];
    for (let i = 0; i < left.length; i++) {
      const l = left[i];
      const r = right[i];
      const al = l < 0 ? -l : l;
      const ar = r < 0 ? -r : r;
      if (al > peak) peak = al;
      if (ar > peak) peak = ar;
      view.setInt16(offset, toInt16(l), true);
      view.setInt16(offset + 2, toInt16(r), true);
      offset += 4;
    }
  }
  return { bytes: new Uint8Array(buffer), frames, peak };
}

function toInt16(sample) {
  const x = sample < -1 ? -1 : sample > 1 ? 1 : sample;
  return x < 0 ? Math.round(x * 32768) : Math.round(x * 32767);
}
