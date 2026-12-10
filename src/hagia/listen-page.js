/**
 * Listen page. Trace one source and one listener, then play a note,
 * a clap, a file, or the microphone through that response.
 * Record writes a wav of the headphone output.
 */

import { encodeStereoWav } from './wav-file.js';

const RAYS = 5000;
const SECONDS = 14;

const statusEl = document.querySelector('#status');
const bandsEl = document.querySelector('#bands');
const sourceEl = document.querySelector('#source');
const listenerEl = document.querySelector('#listener');
const traceBtn = document.querySelector('#trace');
const noteBtn = document.querySelector('#note');
const clapBtn = document.querySelector('#clap');
const micBtn = document.querySelector('#mic');
const recordBtn = document.querySelector('#record');
const fileEl = document.querySelector('#file');
const loudEl = document.querySelector('#loud');
const meterEl = document.querySelector('#meter');

let positions = {};
let audioCtx = null;
let master = null;
let convolver = null;
let analyser = null;
let micStream = null;
let micNode = null;
let worker = null;
let requestId = 0;
let playing = null;
let readyKey = '';
let pendingKeys = new Map();
let micSource = null;
let recordTap = null;
let recordSink = null;
let recording = false;
let recordLabel = '';
let recordLeft = [];
let recordRight = [];

function setStatus(text) {
  statusEl.textContent = text;
}

function pairKey() {
  return `${sourceEl.value}|${listenerEl.value}|${audioCtx ? audioCtx.sampleRate : ''}`;
}

function selected(id) {
  const p = positions[id];
  return { id, east: p.east, north: p.north, up: p.up };
}

async function ensureAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    return audioCtx;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  audioCtx = new Ctx();
  master = audioCtx.createGain();
  master.gain.value = Number(loudEl.value);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 1024;
  master.connect(analyser);
  analyser.connect(audioCtx.destination);
  requestAnimationFrame(paintMeter);
  return audioCtx;
}

function paintMeter() {
  if (!analyser) return;
  const bins = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(bins);
  let peak = 0;
  for (let i = 0; i < bins.length; i++) {
    const a = bins[i] < 0 ? -bins[i] : bins[i];
    if (a > peak) peak = a;
  }
  meterEl.style.width = `${Math.min(100, peak * 140)}%`;
  requestAnimationFrame(paintMeter);
}

function stopMic() {
  if (micNode) {
    micNode.disconnect();
    micNode = null;
  }
  if (micSource) {
    micSource.disconnect();
    micSource = null;
  }
  if (micStream) {
    for (const track of micStream.getTracks()) track.stop();
    micStream = null;
  }
  micBtn.textContent = 'Microphone';
  micBtn.setAttribute('aria-pressed', 'false');
}

function stopPlaying() {
  if (playing) {
    try { playing.stop(); } catch { /* already ended */ }
    playing.disconnect();
    playing = null;
  }
}

function playBuffer(samples) {
  stopPlaying();
  const buffer = audioCtx.createBuffer(1, samples.length, audioCtx.sampleRate);
  buffer.copyToChannel(samples, 0);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.connect(convolver);
  src.start();
  playing = src;
  src.onended = () => {
    if (playing === src) playing = null;
  };
}

function sungNote(sampleRate) {
  const dur = 1.6;
  const n = Math.floor(dur * sampleRate);
  const data = new Float32Array(n);
  const f0 = 196;
  const harmonics = [1, 0.55, 0.32, 0.18, 0.1, 0.06, 0.03];
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    let env = 1;
    if (t < 0.04) env = t / 0.04;
    else if (t > dur - 0.15) env = Math.max(0, (dur - t) / 0.15);
    let s = 0;
    for (let h = 0; h < harmonics.length; h++) {
      s += harmonics[h] * Math.sin(2 * Math.PI * f0 * (h + 1) * t);
    }
    data[i] = (env * s) / 2.4;
  }
  return data;
}

function clap(sampleRate) {
  const n = Math.floor(0.05 * sampleRate);
  const data = new Float32Array(n);
  let hold = 0;
  for (let i = 0; i < n; i++) {
    hold = hold * 0.96 + (Math.random() * 2 - 1) * 0.04;
    const env = Math.exp(-i / (0.005 * sampleRate));
    data[i] = hold * env * 8;
  }
  return data;
}

function setPlaybackEnabled(on) {
  noteBtn.disabled = !on;
  clapBtn.disabled = !on;
  micBtn.disabled = !on;
  fileEl.disabled = !on;
  if (!recording) recordBtn.disabled = !on;
}

function ensureRecordTap() {
  if (recordTap) return;
  recordSink = audioCtx.createGain();
  recordSink.gain.value = 0;
  recordTap = audioCtx.createScriptProcessor(4096, 2, 2);
  recordTap.onaudioprocess = (event) => {
    if (!recording) return;
    recordLeft.push(new Float32Array(event.inputBuffer.getChannelData(0)));
    recordRight.push(new Float32Array(event.inputBuffer.getChannelData(1)));
  };
  master.connect(recordTap);
  recordTap.connect(recordSink);
  recordSink.connect(audioCtx.destination);
}

function saveRecording() {
  recording = false;
  recordBtn.textContent = 'Record to a wav';
  recordBtn.setAttribute('aria-pressed', 'false');
  const captured = encodeStereoWav(recordLeft, recordRight, audioCtx.sampleRate);
  recordLeft = [];
  recordRight = [];
  if (captured.frames < 1) {
    setStatus('Nothing was recorded.');
    return '';
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const name = `hagia-${recordLabel}-${stamp}.wav`;
  const url = URL.createObjectURL(new Blob([captured.bytes], { type: 'audio/wav' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  const seconds = captured.frames / audioCtx.sampleRate;
  setStatus(`Saved ${name}. ${seconds.toFixed(1)} seconds, peak ${captured.peak.toFixed(2)}. That file is what the headphones played.`);
  return name;
}

function formatBands(bands) {
  return bands
    .map((band) => `${band.freq} Hz  ${band.rt60.toFixed(1)} s`)
    .join('\n');
}

async function trace() {
  await ensureAudio();
  if (recording) saveRecording();
  stopMic();
  stopPlaying();
  setPlaybackEnabled(false);
  const id = ++requestId;
  pendingKeys.set(id, pairKey());
  setStatus('Tracing the shell. This usually takes well under a minute. The page will stay up.');
  bandsEl.textContent = '';
  if (!worker) {
    worker = new Worker('./src/hagia/listen-worker.js', { type: 'module' });
    worker.onmessage = (event) => {
      const msg = event.data;
      const answeredKey = pendingKeys.get(msg.id);
      pendingKeys.delete(msg.id);
      if (msg.id !== requestId) return;
      traceBtn.disabled = false;
      if (msg.error) {
        setStatus(msg.error);
        return;
      }
      if (convolver) convolver.disconnect();
      convolver = audioCtx.createConvolver();
      convolver.normalize = false;
      const buffer = audioCtx.createBuffer(2, msg.left.length, msg.sampleRate);
      buffer.copyToChannel(msg.left, 0);
      buffer.copyToChannel(msg.right, 1);
      convolver.buffer = buffer;
      convolver.connect(master);
      readyKey = answeredKey || pairKey();
      setPlaybackEnabled(true);
      const direct = Math.round(msg.directMs);
      setStatus(
        `Ready. Direct sound at ${direct} ms. The response is ${msg.irSeconds.toFixed(1)} s long, traced in ${(msg.computeMs / 1000).toFixed(1)} s. `
        + 'Use headphones if the microphone is on, or the room will feed back. '
        + 'The bass of this shell rings longer than the 2000 museum survey. Nothing here was tuned to that survey.',
      );
      bandsEl.textContent = formatBands(msg.bands);
    };
  }
  traceBtn.disabled = true;
  worker.postMessage({
    id,
    sampleRate: audioCtx.sampleRate,
    source: selected(sourceEl.value),
    listener: selected(listenerEl.value),
    numRays: RAYS,
    seconds: SECONDS,
  });
}

function markStale() {
  if (!readyKey) return;
  if (pairKey() === readyKey) return;
  if (recording) saveRecording();
  setPlaybackEnabled(false);
  stopMic();
  setStatus('Source or listener changed. Trace again to hear the new pair.');
  bandsEl.textContent = '';
  readyKey = '';
}

loudEl.addEventListener('input', () => {
  if (master) master.gain.value = Number(loudEl.value);
});

traceBtn.addEventListener('click', () => {
  trace().catch((err) => {
    traceBtn.disabled = false;
    setStatus(String(err && err.stack ? err.stack : err));
  });
});

noteBtn.addEventListener('click', async () => {
  await ensureAudio();
  playBuffer(sungNote(audioCtx.sampleRate));
  setStatus('A sung G, then the room. The tail is the shell, not a recording of Hagia Sophia.');
});

clapBtn.addEventListener('click', async () => {
  await ensureAudio();
  playBuffer(clap(audioCtx.sampleRate));
  setStatus('A short clap, then the room.');
});

recordBtn.addEventListener('click', async () => {
  await ensureAudio();
  if (!convolver) {
    setStatus('Trace the room first. Recording saves the sound after the shell is in the headphones.');
    return;
  }
  if (recording) {
    saveRecording();
    return;
  }
  ensureRecordTap();
  recordLeft = [];
  recordRight = [];
  recordLabel = `${sourceEl.value}-to-${listenerEl.value}`;
  recording = true;
  recordBtn.disabled = false;
  recordBtn.textContent = 'Stop and save';
  recordBtn.setAttribute('aria-pressed', 'true');
  setStatus('Recording what you hear. Microphone, a note, or a file. Stop saves a stereo wav. Leave a little silence at the end if you want the tail.');
});

micBtn.addEventListener('click', async () => {
  await ensureAudio();
  if (micStream) {
    stopMic();
    setStatus('Microphone off.');
    return;
  }
  micStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  micSource = audioCtx.createMediaStreamSource(micStream);
  micNode = audioCtx.createGain();
  micNode.gain.value = 2.5;
  micSource.connect(micNode);
  micNode.connect(convolver);
  micBtn.textContent = 'Microphone off';
  micBtn.setAttribute('aria-pressed', 'true');
  setStatus('Microphone is live. Headphones, or it will howl. Speak, and the shell answers.');
});

fileEl.addEventListener('change', async () => {
  const file = fileEl.files && fileEl.files[0];
  if (!file) return;
  await ensureAudio();
  setStatus(`Reading ${file.name}…`);
  const bytes = await file.arrayBuffer();
  const decoded = await audioCtx.decodeAudioData(bytes.slice(0));
  const n = decoded.length;
  const mono = new Float32Array(n);
  const channels = decoded.numberOfChannels;
  for (let c = 0; c < channels; c++) {
    const ch = decoded.getChannelData(c);
    for (let i = 0; i < n; i++) mono[i] += ch[i] / channels;
  }
  playBuffer(mono);
  setStatus(`Playing ${file.name} through the shell. The file itself is dry. The tail is the model.`);
});

sourceEl.addEventListener('change', markStale);
listenerEl.addEventListener('change', markStale);

const response = await fetch('./config/positions.json');
const config = await response.json();
positions = config.positions;
const names = Object.keys(positions);
for (const name of names) {
  const optA = document.createElement('option');
  optA.value = name;
  optA.textContent = name;
  sourceEl.append(optA);
  const optB = document.createElement('option');
  optB.value = name;
  optB.textContent = name;
  listenerEl.append(optB);
}
sourceEl.value = 'ambo';
listenerEl.value = 'nave_center';
setStatus('Pick a voice and a listener, then trace. Default is the ambo, heard under the dome. Empty church, no carpet.');
