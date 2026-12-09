#!/usr/bin/env node
/**
 * Repertoire checker: builds every catalogue piece the way the player does and reports, per
 * piece, what can go wrong when a sequence or transcription is turned into organ events.
 *
 *   node tools/check_repertoire.mjs              every piece
 *   node tools/check_repertoire.mjs <id> ...     only these pieces
 *   node tools/check_repertoire.mjs --json       machine-readable output
 *   node tools/check_repertoire.mjs --write-durations [<id> ...]
 *                                                 also write each piece's real duration into
 *                                                 its `durationSec` in src/repertoire.js
 *
 * Adding a piece: write its catalogue entry with `durationSec: 0`, run with
 * --write-durations <id>, then run again without it; the second run must show no problems.
 *
 * Per piece: real duration vs the catalogue's durationSec, note count and notes per division,
 * notes outside each division's compass (must be zero), peak simultaneous keys, an estimate of
 * peak pipe voices from the registration in force (the worklet has 160), the busiest second,
 * longest silence, shortest note, unbalanced note on/off pairs (stuck or orphan notes),
 * unknown stops or presets, events out of order, and what the parser had to fix (octave
 * folds, merged unisons, restruck keys, skipped doubling tracks).
 *
 * Hard failures (exit code 1): load errors, out-of-compass notes, stuck or orphan notes,
 * unknown stops or presets, unsorted events, durationSec off by more than 1 s.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { REPERTOIRE, loadScoreWithReport } from '../src/repertoire.js';
import { ORGAN_COMPASS } from '../src/midi-parser.js';
import { REGISTRATION_PRESETS } from '../src/demo-scores.js';
import { STOP_CATALOG } from '../src/pipe-layout.js';

const VOICE_LIMIT = 160;
const args = process.argv.slice(2);
const json = args.includes('--json');
const writeDurations = args.includes('--write-durations');
const ids = args.filter((a) => !a.startsWith('--'));

// fetch() for file: URLs (Node's fetch does not read files).
const fileFetch = async (url) => {
  const u = new URL(url);
  if (u.protocol !== 'file:') return fetch(url);
  try {
    const buf = await readFile(fileURLToPath(u));
    return { ok: true, status: 200, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  } catch {
    return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
  }
};

const STOP_BY_ID = new Map(STOP_CATALOG.map((s) => [s.id, s]));
const ranksOf = (stopId) => (STOP_BY_ID.get(stopId)?.type === 'mixture' ? 4 : 1);

function analyse(entry, score) {
  const problems = [];
  const warnings = [];
  const ev = score.events;
  for (let i = 1; i < ev.length; i++) {
    if (ev[i].t < ev[i - 1].t) {
      problems.push(`events out of order at index ${i} (t=${ev[i].t})`);
      break;
    }
  }

  // Registration state, as main.js applies it.
  let active = new Set();
  let couplers = { swellToGreat: false, greatToPedal: false, swellToPedal: false };
  const rankCount = () => {
    const per = { great: 0, swell: 0, pedal: 0 };
    for (const id of active) {
      const s = STOP_BY_ID.get(id);
      if (s) per[s.division] += ranksOf(id);
    }
    return {
      great: per.great + (couplers.swellToGreat ? per.swell : 0),
      swell: per.swell,
      pedal: per.pedal + (couplers.greatToPedal ? per.great : 0) + (couplers.swellToPedal ? per.swell : 0),
    };
  };
  let ranks = rankCount();

  const held = new Map(); // manual:midi -> start
  const perDivision = { great: 0, swell: 0, pedal: 0 };
  const outside = { great: 0, swell: 0, pedal: 0 };
  const heldPer = { great: 0, swell: 0, pedal: 0 };
  let notes = 0;
  let peakKeys = 0;
  let peakKeysAt = 0;
  let peakVoices = 0;
  let peakVoicesAt = 0;
  let shortest = Infinity;
  let shortestAt = 0;
  let orphanOffs = 0;
  let doubleOns = 0;
  let firstOn = null;
  let lastOff = 0;
  let silenceStart = null;
  let longestSilence = 0;
  let longestSilenceAt = 0;
  const onsets = [];
  let silentNotes = 0;

  for (const e of ev) {
    if (e.type === 'preset') {
      const p = REGISTRATION_PRESETS[e.preset];
      if (!p) problems.push(`unknown preset "${e.preset}" at ${e.t}s`);
      else {
        active = new Set(p.stops);
        couplers = { ...p.couplers };
      }
      ranks = rankCount();
    } else if (e.type === 'stops') {
      for (const id of e.stops) if (!STOP_BY_ID.has(id)) problems.push(`unknown stop "${id}" at ${e.t}s`);
      active = new Set(e.stops);
      ranks = rankCount();
    } else if (e.type === 'swell') {
      if (!(e.value >= 0 && e.value <= 1)) problems.push(`swell value ${e.value} at ${e.t}s`);
    } else if (e.type === 'on') {
      const k = `${e.manual}:${e.midi}`;
      if (held.has(k)) {
        doubleOns++;
        continue;
      }
      const [lo, hi] = ORGAN_COMPASS[e.manual] || [0, 127];
      if (e.midi < lo || e.midi > hi) outside[e.manual]++;
      held.set(k, e.t);
      heldPer[e.manual]++;
      notes++;
      perDivision[e.manual]++;
      onsets.push(e.t);
      if (firstOn === null) firstOn = e.t;
      if (silenceStart !== null) {
        const gap = e.t - silenceStart;
        if (gap > longestSilence) {
          longestSilence = gap;
          longestSilenceAt = silenceStart;
        }
        silenceStart = null;
      }
      const keys = held.size;
      if (keys > peakKeys) {
        peakKeys = keys;
        peakKeysAt = e.t;
      }
      const voices = heldPer.great * ranks.great + heldPer.swell * ranks.swell + heldPer.pedal * ranks.pedal;
      if (voices > peakVoices) {
        peakVoices = voices;
        peakVoicesAt = e.t;
      }
      if (ranks[e.manual] === 0) silentNotes++;
    } else if (e.type === 'off') {
      const k = `${e.manual}:${e.midi}`;
      if (!held.has(k)) {
        orphanOffs++;
        continue;
      }
      const d = e.t - held.get(k);
      if (d < shortest) {
        shortest = d;
        shortestAt = e.t;
      }
      held.delete(k);
      heldPer[e.manual]--;
      lastOff = Math.max(lastOff, e.t);
      if (held.size === 0) silenceStart = e.t;
    }
  }
  if (held.size) problems.push(`${held.size} stuck note(s): ${[...held.keys()].slice(0, 5).join(', ')}`);
  if (orphanOffs) problems.push(`${orphanOffs} note-off(s) without a note-on`);
  if (doubleOns) problems.push(`${doubleOns} note-on(s) for a key already held`);
  for (const m of Object.keys(outside)) if (outside[m]) problems.push(`${outside[m]} ${m} note(s) outside the compass ${ORGAN_COMPASS[m].join('–')}`);
  if (silentNotes) warnings.push(`${silentNotes} note(s) played on a division with no stop drawn`);
  if (peakVoices > VOICE_LIMIT) warnings.push(`estimated ${peakVoices} pipe voices at ${peakVoicesAt.toFixed(1)}s (worklet limit ${VOICE_LIMIT}; oldest voices are stolen)`);
  if (longestSilence > 4) warnings.push(`silence of ${longestSilence.toFixed(1)}s at ${longestSilenceAt.toFixed(1)}s`);
  if (shortest < 0.05) warnings.push(`very short note (${(shortest * 1000).toFixed(0)} ms) at ${shortestAt.toFixed(2)}s`);

  // Busiest second: attacks per second, a check on tempo plausibility.
  let busiest = 0;
  let busiestAt = 0;
  for (let i = 0, j = 0; i < onsets.length; i++) {
    while (onsets[i] - onsets[j] > 1) j++;
    if (i - j + 1 > busiest) {
      busiest = i - j + 1;
      busiestAt = onsets[j];
    }
  }

  const duration = score.duration;
  const delta = duration - entry.durationSec;
  if (entry.kind !== 'test' && Math.abs(delta) > 1) problems.push(`durationSec ${entry.durationSec} but the score lasts ${duration.toFixed(1)}s`);
  if (entry.kind === 'midi' && perDivision.pedal === 0) warnings.push('no pedal notes');

  return {
    id: entry.id,
    kind: entry.kind,
    duration: +duration.toFixed(1),
    durationSec: entry.durationSec,
    notes,
    perDivision,
    peakKeys,
    peakKeysAt: +peakKeysAt.toFixed(1),
    peakVoices,
    busiestSecond: busiest,
    busiestAt: +busiestAt.toFixed(1),
    longestSilence: +longestSilence.toFixed(2),
    longestSilenceAt: +longestSilenceAt.toFixed(1),
    shortestNote: Number.isFinite(shortest) ? +shortest.toFixed(3) : null,
    report: score.report || null,
    problems,
    warnings,
  };
}

const entries = REPERTOIRE.filter((e) => !ids.length || ids.includes(e.id));
if (ids.length && entries.length !== ids.length) {
  const known = new Set(REPERTOIRE.map((e) => e.id));
  for (const id of ids) if (!known.has(id)) console.error(`unknown id: ${id}`);
}

const results = [];
for (const entry of entries) {
  try {
    const score = await loadScoreWithReport(entry.id, { fetch: fileFetch });
    results.push(analyse(entry, score));
  } catch (err) {
    results.push({ id: entry.id, kind: entry.kind, problems: [`load failed: ${err.message}`], warnings: [] });
  }
}

// --write-durations: put each piece's real duration into its catalogue entry in
// src/repertoire.js (the `durationSec:` that follows the entry's `id:` line), then re-check.
if (writeDurations) {
  const file = new URL('../src/repertoire.js', import.meta.url);
  let src = await readFile(file, 'utf8');
  let changed = 0;
  for (const r of results) {
    if (r.duration === undefined || (r.kind !== 'midi' && r.kind !== 'transcription')) continue;
    const at = src.indexOf(`id: '${r.id}'`);
    if (at < 0) continue;
    const re = /durationSec: [0-9.]+/g;
    re.lastIndex = at;
    const m = re.exec(src);
    if (!m || m.index - at > 600) continue;
    const value = `durationSec: ${Math.round(r.duration * 10) / 10}`;
    if (m[0] === value) continue;
    src = src.slice(0, m.index) + value + src.slice(m.index + m[0].length);
    changed++;
    r.problems = r.problems.filter((p) => !p.startsWith('durationSec'));
    r.durationSec = Math.round(r.duration * 10) / 10;
  }
  await writeFile(file, src);
  console.error(`durationSec updated for ${changed} piece(s)`);
}

const failed = results.filter((r) => r.problems.length);
if (json) {
  console.log(JSON.stringify(results, null, 1));
} else {
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  for (const r of results) {
    if (r.duration === undefined) {
      console.log(`✗ ${r.id}\n    ${r.problems.join('\n    ')}`);
      continue;
    }
    const mark = r.problems.length ? '✗' : r.warnings.length ? '!' : '✓';
    const rep = r.report ? `  folded ${r.report.folded}, merged ${r.report.merged}, restruck ${r.report.restruck}${r.report.skippedTracks.length ? `, skipped tracks ${r.report.skippedTracks.join(' ')}` : ''}` : '';
    console.log(`${mark} ${r.id}  [${r.kind}]  ${fmt(r.duration)} (${r.duration}s, catalogue ${r.durationSec}s)`);
    console.log(`    notes ${r.notes} (great ${r.perDivision.great}, swell ${r.perDivision.swell}, pedal ${r.perDivision.pedal})  peak keys ${r.peakKeys} @${r.peakKeysAt}s  est. voices ${r.peakVoices}  busiest ${r.busiestSecond}/s @${r.busiestAt}s  longest silence ${r.longestSilence}s @${r.longestSilenceAt}s  shortest ${r.shortestNote}s${rep}`);
    for (const p of r.problems) console.log(`    ✗ ${p}`);
    for (const w of r.warnings) console.log(`    ! ${w}`);
  }
  const total = results.reduce((s, r) => s + (r.duration || 0), 0);
  console.log(`\n${results.length} pieces, ${fmt(total)} of music; ${failed.length} with problems, ${results.filter((r) => !r.problems.length && r.warnings.length).length} with warnings only.`);
}
process.exitCode = failed.length ? 1 : 0;
