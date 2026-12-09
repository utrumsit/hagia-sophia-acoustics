/**
 * The open score on the console's music desk: a two-page texture that shows the notes of the
 * piece being played, and turns as the piece goes. src/sheet-layout.js decides what goes
 * where; this file draws it. The texture is redrawn only when the spread changes, never per
 * frame.
 */
import * as THREE from 'three';
import { layoutScore, spreadAt, SHEET } from '../sheet-layout.js';

const TEX_W = 2048;
const TEX_H = 1024;
const PW = 250;                           // one page, in drawing units
const PH = 330;
const SP = 1.6;                           // distance between staff lines
const STAFF_Y = [0, 14.5, 30];            // right hand, left hand, pedals
const FIRST_PAGE_YS = [55, 109, 163, 217, 271];
const PAGE_YS = [24, 82, 140, 198, 256];
const PAPER_COLOR = '#dcd5c1';            // ~0.68 linear
const INK = '#1d1915';
const SERIF = 'Georgia, "Times New Roman", serif';
const STEM = 5.6;
const HEAD_RX = 1.15;
const TURN_EARLY_SEC = 0.4;               // the page turns just before its last note ends

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Glyphs
// ---------------------------------------------------------------------------

function pen(ctx) {
  const line = (x0, y0, x1, y1, w) => {
    ctx.lineWidth = w * 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };

  const trebleClef = (x, yBottom) => {
    const sp = SP;
    const gy = yBottom - sp;
    ctx.lineWidth = 0.34;
    ctx.beginPath();
    ctx.moveTo(x, gy + 0.2 * sp);
    ctx.bezierCurveTo(x - 1.1 * sp, gy + 0.9 * sp, x - 1.6 * sp, gy - 0.9 * sp, x - 0.1 * sp, gy - 1.2 * sp);
    ctx.bezierCurveTo(x + 1.4 * sp, gy - 1.3 * sp, x + 1.5 * sp, gy + 1.0 * sp, x, gy + 1.0 * sp);
    ctx.bezierCurveTo(x - 1.9 * sp, gy + 1.0 * sp, x - 2.0 * sp, gy - 1.8 * sp, x - 0.2 * sp, gy - 3.4 * sp);
    ctx.bezierCurveTo(x + 0.9 * sp, gy - 4.6 * sp, x + 0.8 * sp, gy - 6.0 * sp, x + 0.1 * sp, gy - 5.9 * sp);
    ctx.bezierCurveTo(x - 0.6 * sp, gy - 5.6 * sp, x - 0.3 * sp, gy - 3.5 * sp, x + 0.2 * sp, gy + 2.3 * sp);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - 0.3 * sp, gy + 2.3 * sp, 0.4 * sp, 0, Math.PI * 2);
    ctx.fill();
  };

  const bassClef = (x, yTop) => {
    const sp = SP;
    const fy = yTop + sp;
    ctx.beginPath();
    ctx.arc(x - 0.9 * sp, fy, 0.42 * sp, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(x - 0.9 * sp, fy);
    ctx.bezierCurveTo(x - 0.7 * sp, fy - 1.3 * sp, x + 1.2 * sp, fy - 1.3 * sp, x + 1.1 * sp, fy + 0.2 * sp);
    ctx.bezierCurveTo(x + 1.0 * sp, fy + 1.6 * sp, x, fy + 2.3 * sp, x - 1.1 * sp, fy + 2.8 * sp);
    ctx.stroke();
    for (const dy of [-0.5, 0.5]) {
      ctx.beginPath();
      ctx.arc(x + 1.8 * sp, fy + dy * sp, 0.2 * sp, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const flat = (x, y) => {
    line(x - 0.5, y - 2.2 * SP, x - 0.5, y + 0.6 * SP, 0.18);
    ctx.lineWidth = 0.26;
    ctx.beginPath();
    ctx.moveTo(x - 0.5, y - 0.3 * SP);
    ctx.bezierCurveTo(x + 0.5 * SP, y - 1.0 * SP, x + 0.5 * SP, y + 0.2 * SP, x - 0.5, y + 0.6 * SP);
    ctx.stroke();
  };

  const sharp = (x, y) => {
    line(x - 0.42, y - 2.1, x - 0.42, y + 2.3, 0.13);
    line(x + 0.42, y - 2.3, x + 0.42, y + 2.1, 0.13);
    line(x - 0.95, y - 0.45, x + 0.95, y - 0.95, 0.3);
    line(x - 0.95, y + 0.95, x + 0.95, y + 0.45, 0.3);
  };

  const natural = (x, y) => {
    line(x - 0.4, y - 2.2, x - 0.4, y + 0.85, 0.13);
    line(x + 0.4, y - 0.85, x + 0.4, y + 2.2, 0.13);
    line(x - 0.4, y - 0.45, x + 0.4, y - 0.85, 0.3);
    line(x - 0.4, y + 0.85, x + 0.4, y + 0.45, 0.3);
  };

  const accidental = (alt, x, y) => (alt > 0 ? sharp(x, y) : alt < 0 ? flat(x, y) : natural(x, y));

  const head = (x, y, hollow) => {
    ctx.beginPath();
    ctx.ellipse(x, y, HEAD_RX, 0.8, -0.35, 0, Math.PI * 2);
    if (hollow) {
      ctx.lineWidth = 0.42;
      ctx.stroke();
    } else {
      ctx.fill();
    }
  };

  return { line, trebleClef, bassClef, flat, sharp, natural, accidental, head };
}

// ---------------------------------------------------------------------------
// One staff of one line
// ---------------------------------------------------------------------------

const avgPos = (notes) => notes.reduce((a, n) => a + n.pos, 0) / notes.length;

/**
 * Heads, ledger lines, accidentals and dots of one chord. Returns the y of its top and bottom
 * heads. Seconds are split across the stem, as engravers do.
 */
function drawHeads(ctx, g, x, notes, top, up, hollow) {
  const sorted = [...notes].sort((a, b) => (up ? b.pos - a.pos : a.pos - b.pos));
  let prev = null;
  let prevShifted = false;
  let yMin = Infinity;
  let yMax = -Infinity;
  let accSlot = 0;
  let lastAccPos = null;
  for (const n of sorted) {
    const y = top + n.pos * SP * 0.5;
    const shifted = prev !== null && Math.abs(n.pos - prev) === 1 && !prevShifted;
    const hx = shifted ? x + (up ? 1 : -1) * 1.9 : x;
    g.head(hx, y, hollow);
    if (n.dotted) {
      ctx.beginPath();
      ctx.arc(x + (shifted && up ? 3.9 : 2.1), y - (n.pos % 2 === 0 ? SP * 0.5 : 0), 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    if (n.acc !== undefined) {
      accSlot = lastAccPos !== null && Math.abs(n.pos - lastAccPos) < 5 ? (accSlot + 1) % 2 : 0;
      g.accidental(n.acc, x - 2.75 - accSlot * 1.9 - (shifted && !up ? 1.9 : 0), y);
      lastAccPos = n.pos;
    }
    prev = n.pos;
    prevShifted = shifted;
    yMin = Math.min(yMin, y);
    yMax = Math.max(yMax, y);
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const n of notes) {
    lo = Math.min(lo, n.pos);
    hi = Math.max(hi, n.pos);
  }
  for (let p = -2; p >= lo; p -= 2) g.line(x - 1.8, top + p * SP * 0.5, x + 1.8, top + p * SP * 0.5, 0.18);
  for (let p = 10; p <= hi; p += 2) g.line(x - 1.8, top + p * SP * 0.5, x + 1.8, top + p * SP * 0.5, 0.18);
  return { yMin, yMax };
}

/** A chord that stands alone: whole and half notes, quarters, and unbeamed flagged notes. */
function drawSingle(ctx, g, x, notes, top, up, { hollow = false, stem = true, flags = 0, breve = false } = {}) {
  const { yMin, yMax } = drawHeads(ctx, g, x, notes, top, up, hollow);
  if (breve) {
    for (const n of notes) {
      const y = top + n.pos * SP * 0.5;
      g.line(x - 1.65, y - 1.3, x - 1.65, y + 1.3, 0.2);
      g.line(x + 1.65, y - 1.3, x + 1.65, y + 1.3, 0.2);
    }
  }
  if (!stem) return;
  const sx = x + (up ? 0.95 : -0.95);
  const tip = up ? yMin - STEM : yMax + STEM;
  g.line(sx, up ? yMax : yMin, sx, tip, 0.17);
  for (let f = 0; f < flags; f++) {
    const fy = tip + (up ? 1 : -1) * f * 1.35;
    ctx.lineWidth = 0.34;
    ctx.beginPath();
    ctx.moveTo(sx, fy);
    ctx.quadraticCurveTo(sx + 0.4, fy + (up ? 1.5 : -1.5), sx + 1.9, fy + (up ? 2.9 : -2.9));
    ctx.stroke();
  }
}

/** Fast notes joined under one set of beams. */
function drawBeamed(ctx, g, group, top, up) {
  const sxOf = (e) => e.x + (up ? 0.95 : -0.95);
  const spans = group.map((e) => drawHeads(ctx, g, e.x, e.notes, top, up, false));
  const near = spans.map((s) => (up ? s.yMin : s.yMax));
  const far = spans.map((s) => (up ? s.yMax : s.yMin));
  const n = group.length;
  const dir = up ? -1 : 1;
  let y0 = near[0] + dir * STEM;
  const run = sxOf(group[n - 1]) - sxOf(group[0]);
  const slope = Math.max(-0.12, Math.min(0.12, run > 0 ? (near[n - 1] - near[0]) / run : 0));
  // Move the beam away from the heads until every stem has a decent length.
  let shift = 0;
  group.forEach((e, i) => {
    const yb = y0 + slope * (sxOf(e) - sxOf(group[0]));
    const len = up ? near[i] - yb : yb - near[i];
    if (len < 4.4) shift = Math.max(shift, 4.4 - len);
  });
  y0 += dir * shift;
  const beamY = (e) => y0 + slope * (sxOf(e) - sxOf(group[0]));
  group.forEach((e, i) => g.line(sxOf(e), far[i], sxOf(e), beamY(e), 0.17));
  const thick = up ? 0.85 : -0.85;
  const bar = (xa, ya, xb, yb) => {
    ctx.beginPath();
    ctx.moveTo(xa - 0.08, ya);
    ctx.lineTo(xb + 0.08, yb);
    ctx.lineTo(xb + 0.08, yb + thick);
    ctx.lineTo(xa - 0.08, ya + thick);
    ctx.closePath();
    ctx.fill();
  };
  const levels = Math.max(...group.map((e) => e.beams));
  for (let level = 1; level <= levels; level++) {
    const off = -dir * (level - 1) * 1.3;
    let i = 0;
    while (i < n) {
      if (group[i].beams < level) {
        i++;
        continue;
      }
      let j = i;
      while (j + 1 < n && group[j + 1].beams >= level) j++;
      if (j > i) {
        bar(sxOf(group[i]), beamY(group[i]) + off, sxOf(group[j]), beamY(group[j]) + off);
      } else {
        // A lone shorter note among longer ones: a stub towards its neighbour.
        const stub = (i === 0 ? 1 : -1) * 1.5;
        const xa = sxOf(group[i]);
        const ya = beamY(group[i]) + off;
        bar(Math.min(xa, xa + stub), ya + slope * Math.min(0, stub), Math.max(xa, xa + stub), ya + slope * Math.max(0, stub));
      }
      i = j + 1;
    }
  }
  const mid = (sxOf(group[0]) + sxOf(group[n - 1])) / 2;
  return { x: mid, y: y0 + slope * (mid - sxOf(group[0])) };
}

/** A rest of any written length. `shift` moves it up or down when two voices share the staff. */
function drawRest(ctx, g, it, top) {
  const spec = it.spec;
  const dy = (it.shift || 0) * 2 * SP;
  const x = it.x;
  const y = top + 2 * SP + dy;               // the middle line
  if (spec.head === 'breve' || spec.head === 'whole') {
    ctx.fillRect(x - 1.5, y - SP, 3, 0.8);                // hangs from the line above the middle
  } else if (spec.head === 'half') {
    ctx.fillRect(x - 1.5, y - 0.8, 3, 0.8);               // sits on the middle line
  } else if (!spec.beams) {
    ctx.lineWidth = 0.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 0.5, y - 2.4);
    ctx.lineTo(x + 0.7, y - 0.9);
    ctx.lineTo(x - 0.5, y + 0.3);
    ctx.lineTo(x + 0.6, y + 1.2);
    ctx.quadraticCurveTo(x - 1.5, y + 0.7, x - 0.1, y + 2.5);
    ctx.stroke();
  } else {
    const n = spec.beams;
    const topY = y - 0.9 - (n - 1) * 0.8;
    g.line(x + 0.9, topY - 0.4, x - 0.2 - (n - 1) * 0.25, topY + 3.2 + (n - 1) * 1.6, 0.2);
    for (let k = 0; k < n; k++) {
      const yy = topY + k * 1.6;
      const sx = x + 0.9 - k * 0.42;
      ctx.beginPath();
      ctx.arc(sx - 1.7, yy, 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 0.26;
      ctx.beginPath();
      ctx.moveTo(sx - 1.7, yy + 0.35);
      ctx.quadraticCurveTo(sx - 0.6, yy + 0.6, sx, yy - 0.3);
      ctx.stroke();
    }
  }
  if (spec.dots) {
    ctx.beginPath();
    ctx.arc(x + 2.3, y - SP * 0.5, 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Ties: to the next note of the same pitch, or off the end of the line and in at the next. */
function drawTies(ctx, it, line, top, up) {
  const arc = (xa, xb, y) => {
    const side = up ? 1 : -1;                 // away from the stem
    const depth = side * (0.9 + Math.min(1.3, (xb - xa) * 0.07));
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.moveTo(xa, y + side * 0.95);
    ctx.quadraticCurveTo((xa + xb) / 2, y + side * 0.95 + depth, xb, y + side * 0.95);
    ctx.stroke();
  };
  for (const n of it.notes) {
    const y = top + n.pos * SP * 0.5;
    if (it.tie) arc(it.x + 1.3, it.to && it.to.line === line.index ? it.to.x - 1.3 : Math.max(it.x + 3, line.endX - 0.6), y);
    if (it.from && it.from.line !== line.index) arc(it.x - 4.6, it.x - 1.3, y);
  }
}

function drawStaffNotes(ctx, g, line, staff, top) {
  for (let voice = 0; voice < 2; voice++) {
    const seq = line.items.filter((it) => it.staff === staff && it.voice === voice);
    let group = [];
    const dirOf = (list) => list[0].up ?? avgPos(list.flatMap((it) => it.notes)) > 4;
    const flush = () => {
      if (!group.length) return;
      const up = dirOf(group);
      if (group.length === 1) {
        drawSingle(ctx, g, group[0].x, group[0].notes, top, up, { flags: group[0].beams });
      } else {
        const beam = drawBeamed(ctx, g, group, top, up);
        if (group.every((it) => it.spec.tuplet)) {
          ctx.font = `italic bold 3.3px ${SERIF}`;
          ctx.textAlign = 'center';
          ctx.fillText('3', beam.x, beam.y + (up ? -1.0 : 3.4));
        }
      }
      for (const it of group) drawTies(ctx, it, line, top, up);
      group = [];
    };
    for (const it of seq) {
      if (it.kind === 'rest') {
        flush();
        drawRest(ctx, g, it, top);
        continue;
      }
      if (!it.beams) {
        flush();
        const up = dirOf([it]);
        const head = it.spec.head;
        drawSingle(ctx, g, it.x, it.notes, top, up, {
          hollow: head !== 'filled',
          stem: head === 'half' || head === 'filled',
          breve: head === 'breve',
        });
        drawTies(ctx, it, line, top, up);
        continue;
      }
      // Beam what falls in one beat with nothing between.
      const prev = group[group.length - 1];
      if (prev && (prev.bar !== it.bar || prev.beat !== it.beat || prev.u + prev.dur !== it.u)) flush();
      group.push(it);
    }
    flush();
  }
}

// ---------------------------------------------------------------------------
// Lines and pages
// ---------------------------------------------------------------------------

function drawSystemFrame(ctx, g, y, keySignature, meter, endX = SHEET.staffX1) {
  const x0 = SHEET.staffX0;
  const tops = STAFF_Y.map((d) => y + d);
  const bottom = tops[2] + 4 * SP;
  for (const t of tops) {
    for (let l = 0; l < 5; l++) g.line(x0, t + l * SP, endX, t + l * SP, 0.19);
  }
  g.line(x0, y, x0, bottom, 0.3);
  // Brace over the two manual staves
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.moveTo(x0 - 1.2, y);
  ctx.bezierCurveTo(x0 - 3.4, y + 4, x0 - 0.6, y + 8, x0 - 3.2, y + 10.4);
  ctx.bezierCurveTo(x0 - 0.6, y + 12.8, x0 - 3.4, y + 17, x0 - 1.2, tops[1] + 4 * SP);
  ctx.stroke();
  g.trebleClef(x0 + 4.2, tops[0] + 4 * SP);
  g.bassClef(x0 + 4.2, tops[1]);
  g.bassClef(x0 + 4.2, tops[2]);
  let x = x0 + 9.4;
  if (keySignature) {
    keySignature.positions.forEach((p, i) => {
      tops.forEach((t, s) => {
        const yy = t + (p + (s === 0 ? 0 : 2)) * SP * 0.5;
        if (keySignature.sharps) g.sharp(x + i * 2.1, yy);
        else g.flat(x + i * 2.1 + 0.3, yy);
      });
    });
    x += keySignature.count * 2.1;
  }
  if (meter) {
    ctx.font = `bold ${(SP * 2.75).toFixed(2)}px ${SERIF}`;
    ctx.textAlign = 'center';
    for (const t of tops) {
      ctx.fillText(String(meter.num), x + 3, t + 2 * SP - 0.12);
      ctx.fillText(String(meter.den), x + 3, t + 4 * SP - 0.12);
    }
  }
  return { tops, bottom };
}

function drawLine(ctx, g, layout, line, y) {
  const { tops, bottom } = drawSystemFrame(ctx, g, y, layout.keySignature, line.first ? layout.meter : null, line.endX);
  for (const bx of line.barlines) g.line(bx, y, bx, bottom, 0.22);
  if (line.final) {
    g.line(line.endX - 1.3, y, line.endX - 1.3, bottom, 0.22);
    g.line(line.endX, y, line.endX, bottom, 0.8);
  } else if (line.endBar) {
    g.line(line.endX, y, line.endX, bottom, 0.22);
  }
  for (const rest of line.rests) ctx.fillRect(rest.x - 1.5, tops[rest.staff] + SP, 3, 0.8);
  for (let s = 0; s < 3; s++) drawStaffNotes(ctx, g, line, s, tops[s]);
}

function drawPaper(ctx, page, pageNumber) {
  const rng = mulberry32(565 + pageNumber * 31);
  // Ageing: toned edges, a darker gutter, a few foxing spots
  const edge = ctx.createRadialGradient(125, 165, 70, 125, 165, 230);
  edge.addColorStop(0, 'rgba(120,92,48,0)');
  edge.addColorStop(1, 'rgba(120,92,48,0.20)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, PW, PH);
  const gx = page === 0 ? PW : 0;
  const gutter = ctx.createLinearGradient(gx, 0, gx + (page === 0 ? -26 : 26), 0);
  gutter.addColorStop(0, 'rgba(60,44,24,0.34)');
  gutter.addColorStop(1, 'rgba(60,44,24,0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 26; i++) {
    const fx = rng() * PW;
    const fy = rng() * PH;
    const fr = 0.6 + rng() * 2.4;
    const f = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
    f.addColorStop(0, 'rgba(140,96,44,0.20)');
    f.addColorStop(1, 'rgba(140,96,44,0)');
    ctx.fillStyle = f;
    ctx.fillRect(fx - fr, fy - fr, fr * 2, fr * 2);
  }
}

/** Title in capitals: one line if it fits, two if not, never wider than the staves. */
function drawTitle(ctx, title, composer) {
  const text = String(title || '').toUpperCase().replace(/\s+/g, ' ').trim();
  const maxW = 206;
  const fit = (lines, size) => {
    ctx.font = `bold ${size}px ${SERIF}`;
    return Math.max(...lines.map((l) => ctx.measureText(l).width)) <= maxW;
  };
  let lines = [text];
  let size = 9;
  while (size > 6.4 && !fit(lines, size)) size -= 0.4;
  if (!fit(lines, size) && text.includes(' ')) {
    // Break at the space nearest the middle (after a comma for preference).
    const mid = text.length / 2;
    let cut = -1;
    for (let i = 0; i < text.length; i++) {
      if (text[i] !== ' ') continue;
      const score = Math.abs(i - mid) - (text[i - 1] === ',' ? 6 : 0);
      if (cut < 0 || score < Math.abs(cut - mid) - (text[cut - 1] === ',' ? 6 : 0)) cut = i;
    }
    lines = [text.slice(0, cut), text.slice(cut + 1)];
    size = 7.6;
    while (size > 3.6 && !fit(lines, size)) size -= 0.3;
  }
  ctx.textAlign = 'center';
  ctx.font = `bold ${size}px ${SERIF}`;
  if (lines.length === 1) ctx.fillText(lines[0], 125, 25);
  else {
    ctx.fillText(lines[0], 125, 19.5);
    ctx.fillText(lines[1], 125, 19.5 + size * 1.18);
  }
  ctx.font = `italic 4px ${SERIF}`;
  ctx.fillText('pour Grand Orgue', 125, lines.length === 1 ? 32.5 : 19.5 + size * 1.18 + 6.4);
  if (composer) {
    ctx.textAlign = 'right';
    ctx.font = `3.6px ${SERIF}`;
    ctx.fillText(String(composer).toUpperCase(), 235, 38.5);
  }
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

/**
 * @returns {{ texture: THREE.CanvasTexture, canvas: HTMLCanvasElement,
 *   setScore(score: object|null, meta?: {title?: string, composer?: string}): void,
 *   setTime(sec: number): void, info(): object } | null} null where there is no canvas (tools, tests)
 */
export function createSheetMusic() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext('2d');
  const g = pen(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;

  const layouts = new WeakMap();
  const state = { score: null, layout: null, meta: {}, spread: -1 };

  const draw = (spread) => {
    const { layout, meta } = state;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PAPER_COLOR;
    ctx.fillRect(0, 0, TEX_W, TEX_H);
    for (let page = 0; page < 2; page++) {
      const pageIndex = spread * 2 + page;
      ctx.save();
      ctx.translate(page * (TEX_W / 2), 0);
      ctx.scale(TEX_W / 2 / PW, TEX_H / PH);
      ctx.beginPath();
      ctx.rect(0, 0, PW, PH);
      ctx.clip();
      drawPaper(ctx, page, pageIndex);
      ctx.fillStyle = INK;
      ctx.strokeStyle = INK;
      ctx.textBaseline = 'alphabetic';
      const ys = pageIndex === 0 ? FIRST_PAGE_YS : PAGE_YS;
      if (pageIndex === 0 && layout) drawTitle(ctx, meta.title, meta.composer);
      ctx.font = `3.4px ${SERIF}`;
      ctx.textAlign = page === 0 ? 'left' : 'right';
      ctx.fillText(String(pageIndex + 2), page === 0 ? 16 : 236, 14);
      ys.forEach((y, i) => {
        if (!layout) {
          drawSystemFrame(ctx, g, y, null, null);       // an empty manuscript book
          return;
        }
        const line = layout.lines[pageIndex * SHEET.linesPerPage + i];
        if (line) drawLine(ctx, g, layout, line, y);
      });
      ctx.restore();
    }
    state.spread = spread;
    texture.needsUpdate = true;
  };

  draw(0);

  return {
    texture,
    canvas,
    /** Open a score at its first page. The same score again keeps its place. */
    setScore(score, meta = {}) {
      if (score && score === state.score) return;
      let layout = null;
      if (score) {
        layout = layouts.get(score);
        if (layout === undefined) {
          try {
            layout = layoutScore(score);
          } catch (err) {
            console.warn('Sheet music: could not lay out this score.', err);
            layout = null;
          }
          layouts.set(score, layout);
        }
      }
      state.score = score || null;
      state.layout = layout;
      state.meta = { title: meta.title ?? score?.title ?? '', composer: meta.composer ?? score?.composer ?? '' };
      draw(0);
    },
    /** What is on the desk now (for tests): { spread, pages, lines, title }. */
    info() {
      return { spread: state.spread, pages: state.layout?.pages ?? 0, lines: state.layout?.lines.length ?? 0, title: state.meta.title || '' };
    },
    /** Follow the playing position; redraws only when the two pages on the desk change. */
    setTime(sec) {
      if (!state.layout) return;
      const { spread } = spreadAt(state.layout, sec + TURN_EARLY_SEC);
      if (spread !== state.spread) draw(spread);
    },
  };
}
