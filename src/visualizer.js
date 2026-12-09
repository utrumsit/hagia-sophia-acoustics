/**
 * 3D Gothic Cathedral & Acoustic Raycast Visualizer + Multi-Band Schroeder EDC Graph
 *
 * Pure zero-dependency 3D perspective renderer on HTML5 Canvas:
 *   - Interactive orbit camera (drag to rotate, wheel to zoom, preset viewpoints)
 *   - Translucent Gothic cathedral architecture (ribs, stained glass, stone piers, pews, organ facade)
 *   - Actual 3D traced acoustic rays color-coded by bounce order
 *   - Animated luminous wavefront pulses traveling along raycasted paths triggered by live organ audio
 *   - 6-band Schroeder Energy Decay Curve (EDC / RT60) plotter
 */

import { MATERIALS, OCTAVE_BANDS } from './cathedral-geometry.js';

const SPEED_OF_SOUND = 343.0;

const BAND_COLORS = [
  '#e06c53', // 125 Hz (warm bass crimson)
  '#e8984a', // 250 Hz (amber)
  '#e8c962', // 500 Hz (gold)
  '#7bc983', // 1000 Hz (emerald)
  '#5bb5d8', // 2000 Hz (cerulean)
  '#9e89e8', // 4000 Hz (violet)
];

export class CathedralVisualizer {
  constructor(canvas, edcCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.edcCanvas = edcCanvas;
    this.edcCtx = edcCanvas ? edcCanvas.getContext('2d') : null;

    this.cathedral = null;
    this.rays = [];
    this.edcGraph = null;
    this.irDuration = 6.0;

    // Orbit camera spherical coords around cathedral center
    this.cam = {
      yaw: -0.68,       // radians
      pitch: 0.34,      // radians
      dist: 68,         // meters
      targetYaw: -0.68,
      targetPitch: 0.34,
      targetDist: 68,
      autoRotate: false,
    };

    // Wavefront pulse rings emitted when organ plays
    this.pulses = [];
    this.audioLevelL = 0;
    this.audioLevelR = 0;
    this.showRays = true;
    this.rayDensity = 0.65;
    this.lastFrameTime = performance.now();

    this._dragging = false;
    this._lastX = 0;
    this._lastY = 0;
    this._bindEvents();
    this._startLoop();
  }

  _bindEvents() {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => {
      this._dragging = true;
      this._lastX = e.clientX;
      this._lastY = e.clientY;
      this.cam.autoRotate = false;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!this._dragging) return;
      const dx = e.clientX - this._lastX;
      const dy = e.clientY - this._lastY;
      this._lastX = e.clientX;
      this._lastY = e.clientY;
      this.cam.targetYaw -= dx * 0.0075;
      this.cam.targetPitch = Math.max(-0.25, Math.min(1.48, this.cam.targetPitch + dy * 0.0065));
    });
    el.addEventListener('pointerup', () => {
      this._dragging = false;
    });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.cam.targetDist = Math.max(18, Math.min(145, this.cam.targetDist + e.deltaY * 0.06));
    }, { passive: false });
  }

  setCameraPreset(name) {
    this.cam.autoRotate = false;
    switch (name) {
      case 'overview':
        this.cam.targetYaw = -0.68;
        this.cam.targetPitch = 0.34;
        this.cam.targetDist = 68;
        break;
      case 'loft':
        this.cam.targetYaw = 0.32;
        this.cam.targetPitch = 0.14;
        this.cam.targetDist = 42;
        break;
      case 'side':
        this.cam.targetYaw = -Math.PI * 0.5;
        this.cam.targetPitch = 0.06;
        this.cam.targetDist = 74;
        break;
      case 'top':
        this.cam.targetYaw = -Math.PI * 0.5;
        this.cam.targetPitch = 1.46;
        this.cam.targetDist = 82;
        break;
    }
  }

  setCathedral(cathedral) {
    this.cathedral = cathedral;
  }

  setRaycastResult(result) {
    this.rays = result.visualRays || [];
    this.edcGraph = result.edcGraph || null;
    this.irDuration = result.irDuration || 6.0;
    this.renderEDC();
  }

  setAudioLevels(l, r) {
    this.audioLevelL = l;
    this.audioLevelR = r;
  }

  emitAcousticPulse(strength = 1.0) {
    if (this.pulses.length > 10) this.pulses.shift();
    this.pulses.push({
      dist: 0,
      strength: Math.max(0.35, Math.min(1.4, strength)),
      born: performance.now(),
    });
  }

  _resizeCanvas(canvas) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      return true;
    }
    return false;
  }

  _startLoop() {
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;
      this._update(dt);
      this._render3D();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  _update(dt) {
    if (this.cam.autoRotate) {
      this.cam.targetYaw += dt * 0.12;
    }
    this.cam.yaw += (this.cam.targetYaw - this.cam.yaw) * 0.14;
    this.cam.pitch += (this.cam.targetPitch - this.cam.pitch) * 0.14;
    this.cam.dist += (this.cam.targetDist - this.cam.dist) * 0.14;

    // Advance acoustic wavefront pulses (scaled down ~4.5x from physical 343 m/s so eye can savor bounces!)
    const visualSpeed = SPEED_OF_SOUND / 4.8;
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      this.pulses[i].dist += visualSpeed * dt;
      if (this.pulses[i].dist > 260) {
        this.pulses.splice(i, 1);
      }
    }
  }

  _render3D() {
    const canvas = this.canvas;
    const ctx = this.ctx;
    this._resizeCanvas(canvas);
    const W = canvas.width;
    const H = canvas.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    // Rich dark cathedral slate gradient backdrop
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    bg.addColorStop(0, '#18141a');
    bg.addColorStop(0.55, '#100e13');
    bg.addColorStop(1, '#09080b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (!this.cathedral) return;
    const cat = this.cathedral;

    // Camera target at geometric center of cathedral nave
    const cx = 0;
    const cy = cat.bounds.maxY * 0.42;
    const cz = cat.bounds.maxZ * 0.48;

    const cosP = Math.cos(this.cam.pitch);
    const sinP = Math.sin(this.cam.pitch);
    const cosY = Math.cos(this.cam.yaw);
    const sinY = Math.sin(this.cam.yaw);

    const camX = cx + this.cam.dist * cosP * sinY;
    const camY = cy + this.cam.dist * sinP;
    const camZ = cz + this.cam.dist * cosP * cosY;

    // Camera basis (Right, Up, Forward)
    let fX = cx - camX, fY = cy - camY, fZ = cz - camZ;
    const fLen = Math.hypot(fX, fY, fZ) || 1;
    fX /= fLen; fY /= fLen; fZ /= fLen;

    // Camera basis (Right, Up, Forward) with world up = (0, 1, 0)
    // right = forward × worldUp = (-fZ, 0, fX)
    let rX = -fZ, rY = 0, rZ = fX;
    const rLen = Math.hypot(rX, rY, rZ);
    if (rLen < 1e-5) {
      rX = 1; rY = 0; rZ = 0;
    } else {
      rX /= rLen; rY /= rLen; rZ /= rLen;
    }

    // up = right × forward -> uY = rZ*fX - rX*fZ = fX^2 + fZ^2 > 0 (+Y points UP)
    const uX = rY * fZ - rZ * fY;
    const uY = rZ * fX - rX * fZ;
    const uZ = rX * fY - rY * fX;

    const fovScale = Math.min(W, H) * 0.92;

    const project = (pt) => {
      const vx = pt[0] - camX;
      const vy = pt[1] - camY;
      const vz = pt[2] - camZ;
      const pz = vx * fX + vy * fY + vz * fZ;
      if (pz < 0.8) return null;
      const px = vx * rX + vy * rY + vz * rZ;
      const py = vx * uX + vy * uY + vz * uZ;
      const invZ = fovScale / pz;
      return [W * 0.5 + px * invZ, H * 0.5 - py * invZ, pz];
    };

    // 1. Subtle architectural floor grid & stained glass translucent fills
    ctx.lineCap = 'round';
    for (const tri of cat.triangles) {
      if (tri.matKey !== 'stained_glass' && tri.matKey !== 'wood_organ' && tri.matKey !== 'oak_pews') {
        continue;
      }
      const p0 = project(tri.v0);
      const p1 = project(tri.v1);
      const p2 = project(tri.v2);
      if (!p0 || !p1 || !p2) continue;
      const mat = MATERIALS[tri.matKey];
      ctx.fillStyle = mat ? mat.color : 'rgba(180,160,140,0.08)';
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Cathedral architectural edges (vault ribs, nave walls, stone piers, organ facade pipes)
    for (const edge of cat.edges) {
      const p0 = project(edge[0]);
      const p1 = project(edge[1]);
      if (!p0 || !p1) continue;
      const matKey = edge[2];
      const group = edge[3];
      const mat = MATERIALS[matKey];
      ctx.strokeStyle =
        group === 'organ_pipes'
          ? 'rgba(246, 206, 130, 0.78)'
          : mat
            ? mat.stroke
            : 'rgba(200,185,160,0.3)';
      ctx.lineWidth =
        group === 'organ_pipes'
          ? 1.8 * dpr
          : group === 'vault' || group === 'organ'
            ? 1.15 * dpr
            : 0.78 * dpr;
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();
    }

    // 3. Real 3D Traced Acoustic Rays
    if (this.showRays && this.rays.length > 0) {
      const levelBoost = Math.min(1.0, (this.audioLevelL + this.audioLevelR) * 1.1);
      const maxToDraw = Math.max(2, Math.floor(this.rays.length * this.rayDensity));

      for (let rIdx = 0; rIdx < maxToDraw; rIdx++) {
        const ray = this.rays[rIdx];
        const pts = ray.points;
        if (!pts || pts.length < 2) continue;

        let cumDist = 0;
        for (let s = 0; s < pts.length - 1; s++) {
          const a = pts[s];
          const b = pts[s + 1];
          const segLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
          const pa = project(a);
          const pb = project(b);

          if (pa && pb) {
            let color;
            let lw = 1.0 * dpr;
            if (ray.isDirect) {
              color = `rgba(255, 224, 128, ${0.72 + levelBoost * 0.28})`;
              lw = (2.1 + levelBoost * 1.2) * dpr;
            } else if (s === 0) {
              color = `rgba(245, 178, 78, ${0.26 + levelBoost * 0.26})`;
              lw = 1.05 * dpr;
            } else if (s === 1) {
              color = `rgba(226, 108, 74, ${0.20 + levelBoost * 0.22})`;
              lw = 0.9 * dpr;
            } else if (s === 2) {
              color = `rgba(176, 94, 198, ${0.15 + levelBoost * 0.18})`;
              lw = 0.78 * dpr;
            } else {
              color = `rgba(98, 168, 228, ${0.11 + levelBoost * 0.14})`;
              lw = 0.65 * dpr;
            }

            ctx.strokeStyle = color;
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.moveTo(pa[0], pa[1]);
            ctx.lineTo(pb[0], pb[1]);
            ctx.stroke();

            // Draw animated wavefront sparks traveling along this ray segment!
            for (let p = 0; p < this.pulses.length; p++) {
              const pulse = this.pulses[p];
              if (pulse.dist >= cumDist && pulse.dist <= cumDist + segLen && segLen > 0.05) {
                const frac = (pulse.dist - cumDist) / segLen;
                const wx = a[0] + (b[0] - a[0]) * frac;
                const wy = a[1] + (b[1] - a[1]) * frac;
                const wz = a[2] + (b[2] - a[2]) * frac;
                const pw = project([wx, wy, wz]);
                if (pw) {
                  const fade = Math.max(0, 1.0 - pulse.dist / 230) * pulse.strength;
                  const rad = (ray.isDirect ? 4.2 : 2.5) * dpr * Math.max(0.5, fade);
                  ctx.fillStyle = ray.isDirect
                    ? `rgba(255, 244, 180, ${0.95 * fade})`
                    : s <= 1
                      ? `rgba(255, 196, 96, ${0.85 * fade})`
                      : `rgba(128, 212, 255, ${0.75 * fade})`;
                  ctx.beginPath();
                  ctx.arc(pw[0], pw[1], rad, 0, Math.PI * 2);
                  ctx.fill();
                }
              }
            }
          }
          cumDist += segLen;
        }
      }
    }

    // 4. Organ Acoustic Sources (Left C-Chest & Right C#-Chest) in West Gallery
    const drawMarker = (pos, color, label, radiusPx, glowAlpha = 0.35) => {
      const p = project(pos);
      if (!p) return;
      const r = radiusPx * dpr;
      const g = ctx.createRadialGradient(p[0], p[1], 1, p[0], p[1], r * 3.2);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = glowAlpha;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r * 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#120f12';
      ctx.lineWidth = 1.2 * dpr;
      ctx.stroke();

      if (label) {
        ctx.font = `600 ${10 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = 'rgba(245, 236, 220, 0.9)';
        ctx.fillText(label, p[0] + r + 5 * dpr, p[1] + 3.5 * dpr);
      }
    };

    const pulseL = 4.5 + this.audioLevelL * 5.0;
    const pulseR = 4.5 + this.audioLevelR * 5.0;
    drawMarker(cat.sources.left, '#f5c25b', 'C-Chest (L)', pulseL, 0.35 + this.audioLevelL * 0.5);
    drawMarker(cat.sources.right, '#f5c25b', 'C#-Chest (R)', pulseR, 0.35 + this.audioLevelR * 0.5);

    // 5. Listener Ear Position + Orientation Heading Arrow
    const lPos = cat.listener.pos;
    const yawRad = ((cat.listener.yawDeg ?? 180) * Math.PI) / 180;
    const headEnd = [
      lPos[0] + Math.sin(yawRad) * 3.2,
      lPos[1],
      lPos[2] + Math.cos(yawRad) * 3.2,
    ];
    const pL0 = project(lPos);
    const pL1 = project(headEnd);
    if (pL0 && pL1) {
      ctx.strokeStyle = '#5ee3d2';
      ctx.lineWidth = 2.0 * dpr;
      ctx.beginPath();
      ctx.moveTo(pL0[0], pL0[1]);
      ctx.lineTo(pL1[0], pL1[1]);
      ctx.stroke();
    }
    drawMarker(lPos, '#5ee3d2', 'Listener', 5.2, 0.45);

    // Subtle HUD legend in corner
    ctx.font = `500 ${10 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = 'rgba(210, 200, 185, 0.52)';
    ctx.fillText(
      `3D Gothic Nave (${cat.params.length}m × ${cat.params.width}m × ${cat.params.vaultHeight}m) · Drag to orbit · Scroll to zoom`,
      12 * dpr,
      H - 12 * dpr
    );
  }

  renderEDC() {
    if (!this.edcCanvas || !this.edcCtx || !this.edcGraph) return;
    const canvas = this.edcCanvas;
    const ctx = this.edcCtx;
    this._resizeCanvas(canvas);
    const W = canvas.width;
    const H = canvas.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0e0c10';
    ctx.fillRect(0, 0, W, H);

    const padL = 34 * dpr;
    const padR = 10 * dpr;
    const padT = 14 * dpr;
    const padB = 20 * dpr;
    const gw = W - padL - padR;
    const gh = H - padT - padB;

    // Horizontal dB grid lines (0, -20, -40, -60 dB)
    ctx.font = `500 ${9 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.strokeStyle = 'rgba(255, 240, 215, 0.08)';
    ctx.lineWidth = 1 * dpr;
    for (const db of [0, -20, -40, -60]) {
      const y = padT + ((-db) / 65) * gh;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + gw, y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(215, 202, 185, 0.55)';
      ctx.fillText(`${db}dB`, 4 * dpr, y + 3 * dpr);
    }

    // Time ticks
    const maxSec = Math.max(2, Math.ceil(this.irDuration));
    for (let s = 0; s <= maxSec; s += Math.max(1, Math.round(maxSec / 4))) {
      const x = padL + (s / this.irDuration) * gw;
      if (x > padL + gw + 2) continue;
      ctx.fillStyle = 'rgba(215, 202, 185, 0.5)';
      ctx.fillText(`${s}s`, x - 4 * dpr, H - 5 * dpr);
    }

    // Draw all 6 octave-band Schroeder EDC decay curves
    this.edcGraph.forEach((band, bIdx) => {
      const pts = band.points;
      ctx.strokeStyle = BAND_COLORS[bIdx % BAND_COLORS.length];
      ctx.lineWidth = 1.6 * dpr;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const x = padL + (i / (pts.length - 1)) * gw;
        const db = Math.max(-65, Math.min(0, pts[i]));
        const y = padT + ((-db) / 65) * gh;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    // Band legend strip along top-right
    let lx = padL + 6 * dpr;
    ctx.font = `600 ${8.5 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    OCTAVE_BANDS.forEach((f, i) => {
      const label = f >= 1000 ? `${f / 1000}k` : `${f}`;
      ctx.fillStyle = BAND_COLORS[i];
      ctx.fillText(label, lx, 10 * dpr);
      lx += 27 * dpr;
    });
  }
}
