#!/usr/bin/env node
/**
 * Timing report: reads a piece's timing off its event list, with no audio and no browser.
 *
 *   node tools/timing_report.mjs <id>                    bars and runs of the whole piece
 *   node tools/timing_report.mjs <id> <fromBar> <toBar>  only these bars (toBar included)
 *   node tools/timing_report.mjs <id> ... --onsets       also every onset: time, bar:beat,
 *                                                        interval, tempo, notes
 *
 * For a sequenced or transcribed piece (anything built by buildOrganScore) it prints
 *   bars   start time, length in seconds, the tempo range inside the bar (quarter-note bpm; one
 *          number when the bar is in strict time) and the seconds inserted by holds;
 *   runs   every stretch of four or more onsets the same notated distance apart, with the
 *          shortest and longest interval in seconds. In strict time the two are equal; a spread
 *          is a ritardando, a hold or a tempo change inside the run, and should be one you meant.
 * For a built-in score, which has no bars, it prints runs of onsets closer than 0.3 s.
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadScoreWithReport } from '../src/repertoire.js';

const args = process.argv.slice(2);
const showOnsets = args.includes('--onsets');
const [id, fromArg, toArg] = args.filter((a) => !a.startsWith('--'));
if (!id) {
  console.error('usage: node tools/timing_report.mjs <id> [fromBar toBar] [--onsets]');
  process.exit(2);
}

const fileFetch = async (url) => {
  const u = new URL(url);
  if (u.protocol !== 'file:') return fetch(url);
  const buf = await readFile(fileURLToPath(u));
  return { ok: true, status: 200, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
};

const score = await loadScoreWithReport(id, { fetch: fileFetch });
const tl = score.report?.timeline;
const NAMES = ['c', 'c#', 'd', 'eb', 'e', 'f', 'f#', 'g', 'g#', 'a', 'bb', 'b'];
const noteName = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
const trim = (x, d = 3) => String(+x.toFixed(d));

// Distinct onset times (notes within 4 ms of each other are one attack).
const onsets = [];
for (const e of score.events) {
  if (e.type !== 'on') continue;
  const last = onsets[onsets.length - 1];
  if (last && e.t - last.t < 0.004) last.notes.push(e);
  else onsets.push({ t: e.t, notes: [e] });
}

console.log(`${score.id}: ${clock(score.duration)} (${score.duration}s), ${onsets.length} attacks`);

if (!tl) {
  // No bars: runs of attacks closer than 0.3 s.
  console.log('\nruns (attacks closer than 0.3 s)\n   from      to   attacks  interval min / median / max (s)');
  let run = [onsets[0]];
  const flush = () => {
    if (run.length < 5) return;
    const ioi = run.slice(1).map((x, i) => x.t - run[i].t).sort((a, b) => a - b);
    console.log(`${clock(run[0].t).padStart(7)} ${clock(run[run.length - 1].t).padStart(7)}  ${String(run.length).padStart(6)}   ${ioi[0].toFixed(3)} / ${ioi[ioi.length >> 1].toFixed(3)} / ${ioi[ioi.length - 1].toFixed(3)}${ioi[ioi.length - 1] > ioi[0] * 1.02 ? '   uneven' : ''}`);
  };
  for (let i = 1; i < onsets.length; i++) {
    if (onsets[i].t - onsets[i - 1].t < 0.3) run.push(onsets[i]);
    else {
      flush();
      run = [onsets[i]];
    }
  }
  flush();
  process.exit(0);
}

const tpq = tl.ticksPerQuarter;
const lastBar = Math.ceil(tl.barOfTick(tl.endTick) - 1e-9) - 1;
const fromBar = fromArg ? Number(fromArg) : Math.floor(tl.barOfTick(0));
const toBar = toArg ? Number(toArg) : lastBar;
const spanA = tl.tickOfBar(fromBar);
const spanB = Math.min(tl.tickOfBar(toBar + 1), tl.endTick);
const barBeat = (tick) => {
  const bar = Math.floor(tl.barOfTick(tick) + 1e-9);
  return `${bar}:${trim((tick - tl.tickOfBar(bar)) / tpq + 1)}`;
};

// Each attack's tick: the time map never runs backwards, so search it.
const tickOfSec = (sec) => {
  let lo = 0;
  let hi = tl.endTick;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (tl.secOfTick(mid) <= sec + 5e-5) lo = mid;
    else hi = mid - 1;
  }
  return lo;
};
for (const o of onsets) o.tick = tickOfSec(o.t);

console.log('\nbars\n  bar     start   length   tempo (bpm)    holds');
for (let bar = fromBar; bar <= toBar; bar++) {
  const a = tl.tickOfBar(bar);
  const b = Math.min(tl.tickOfBar(bar + 1), tl.endTick);
  if (b <= a) break;
  let lo = Infinity;
  let hi = 0;
  const holds = [];
  for (let t = a; t < b; t++) {
    const d = tl.secOfTick(t + 1) - tl.secOfTick(t);
    // A quarter note slower than 15 s is not a tempo: it is time inserted at tick t + 1.
    if (d * tpq > 15) {
      holds.push(`${trim((t + 1 - a) / tpq + 1)}: +${(d - (tl.secOfTick(t) - tl.secOfTick(t - 1))).toFixed(2)}s`);
      continue;
    }
    const bpm = 60 / (d * tpq);
    if (bpm < lo) lo = bpm;
    if (bpm > hi) hi = bpm;
  }
  const tempo = hi - lo < 0.05 ? lo.toFixed(1) : `${lo.toFixed(1)}–${hi.toFixed(1)}`;
  console.log(`${String(bar).padStart(5)} ${clock(Math.max(0, tl.secOfTick(a))).padStart(9)} ${(tl.secOfTick(b) - tl.secOfTick(a)).toFixed(2).padStart(8)}   ${tempo.padEnd(13)}  ${holds.join('  ')}`);
}

const inSpan = onsets.filter((o) => o.tick >= spanA && o.tick < spanB);
console.log('\nruns (four or more attacks the same notated distance apart)\n   from       to     attacks  step (quarters)  interval min–max (s)   tempo (bpm)');
let uneven = 0;
for (let i = 0; i + 1 < inSpan.length;) {
  const step = inSpan[i + 1].tick - inSpan[i].tick;
  let j = i + 1;
  while (j + 1 < inSpan.length && inSpan[j + 1].tick - inSpan[j].tick === step) j++;
  if (j - i >= 3) {
    let lo = Infinity;
    let hi = 0;
    for (let k = i; k < j; k++) {
      const d = inSpan[k + 1].t - inSpan[k].t;
      if (d < lo) lo = d;
      if (d > hi) hi = d;
    }
    const strict = hi - lo < 0.0006; // event times are rounded to 0.1 ms
    if (!strict) uneven++;
    const bpm = (d) => (60 * step) / tpq / d;
    console.log(`${barBeat(inSpan[i].tick).padStart(8)} ${barBeat(inSpan[j].tick).padStart(8)}  ${String(j - i + 1).padStart(6)}     ${trim(step / tpq, 4).padEnd(8)}       ${strict ? lo.toFixed(4).padEnd(13) : `${lo.toFixed(4)}–${hi.toFixed(4)}`}      ${strict ? bpm(lo).toFixed(1) : `${bpm(hi).toFixed(1)}–${bpm(lo).toFixed(1)}  (not strict)`}`);
  }
  i = j;
}
console.log(`${uneven} run(s) not in strict time.`);

if (showOnsets) {
  console.log('\nonsets\n     time   bar:beat    interval (s)  quarters   bpm   notes');
  let prev = null;
  for (const o of inSpan) {
    const dq = prev ? (o.tick - prev.tick) / tpq : 0;
    const ds = prev ? o.t - prev.t : 0;
    console.log(`${clock(o.t).padStart(9)}  ${barBeat(o.tick).padEnd(9)}  ${prev ? ds.toFixed(3).padStart(8) : '        '}      ${prev ? trim(dq, 4).padEnd(7) : '       '}  ${prev && dq > 0 ? (60 * dq / ds).toFixed(0).padStart(4) : '    '}   ${o.notes.map((e) => `${e.manual[0]}:${noteName(e.midi)}`).join(' ')}`);
    prev = o;
  }
}
