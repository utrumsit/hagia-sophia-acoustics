/**
 * What the Acoustics panel can bring into the building and that can be seen: the nave carpet
 * and the tapestries. (A congregation, the vault tile and dry air are heard but not drawn;
 * taking the pews out only hides the pews the architecture built.)
 *
 * The dimensions come from `furnishingPlan()` in src/cathedral-geometry.js, the same ones the
 * acoustic model uses, so what is heard is what is seen. Everything here is made the first
 * time it is switched on.
 */

import * as THREE from 'three';
import { furnishingPlan } from '../cathedral-geometry.js';

const CARPET_Y = 0.012;                 // above the paving and its inlays
const CARPET_TILE_METERS = 1.4;
const TAPESTRY_PANEL_METERS = 5.6;      // a run of wall is divided into panels about this long
const TAPESTRY_FOLD_DEPTH = 0.035;      // how far the cloth waves in and out of its plane

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Small repeatable random numbers, so the cloth is the same on every visit
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Wool pile: a deep red with a faint diaper pattern and the grain of the weave. */
function paintCarpet(ctx, w, h) {
  ctx.fillStyle = '#4c131b';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(150, 96, 52, 0.20)';
  ctx.lineWidth = 2;
  const step = w / 4;
  for (let i = -4; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step + w, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step - w, h); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(176, 120, 64, 0.26)';
  for (let y = 0; y <= 4; y++) {
    for (let x = 0; x <= 4; x++) {
      ctx.beginPath();
      ctx.arc(x * step + (y % 2 ? step / 2 : 0), y * (h / 4), 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const rand = seeded(11);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0, 0, 0, 0.10)' : 'rgba(255, 220, 200, 0.045)';
    ctx.fillRect(rand() * w, rand() * h, 2, 1);
  }
}

/**
 * A woven hanging: a bordered field strewn with small flowers, three quatrefoil medallions
 * across it, and the ribs of the weave over everything.
 */
function paintTapestry(ctx, w, h, palette, seed) {
  const rand = seeded(seed);
  ctx.fillStyle = palette.border;
  ctx.fillRect(0, 0, w, h);
  const b = h * 0.085;
  ctx.fillStyle = palette.field;
  ctx.fillRect(b, b, w - 2 * b, h - 2 * b);

  // Border: a gold line either side of a run of lozenges
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(b * 0.18, b * 0.18, w - b * 0.36, h - b * 0.36);
  ctx.strokeRect(b * 0.9, b * 0.9, w - b * 1.8, h - b * 1.8);
  ctx.fillStyle = palette.gold;
  const lozenge = (x, y, r) => {
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
  };
  const nx = Math.round(w / (b * 0.9));
  for (let i = 0; i <= nx; i++) {
    const x = b * 0.55 + ((w - b * 1.1) * i) / nx;
    lozenge(x, b * 0.54, b * 0.2);
    lozenge(x, h - b * 0.54, b * 0.2);
  }
  const ny = Math.round(h / (b * 0.9));
  for (let i = 1; i < ny; i++) {
    const y = b * 0.55 + ((h - b * 1.1) * i) / ny;
    lozenge(b * 0.54, y, b * 0.2);
    lozenge(w - b * 0.54, y, b * 0.2);
  }

  // Field: small flowers and leaves, strewn
  for (let i = 0; i < 260; i++) {
    const x = b * 1.3 + rand() * (w - b * 2.6);
    const y = b * 1.3 + rand() * (h - b * 2.6);
    const r = 2.2 + rand() * 2.2;
    ctx.fillStyle = palette.leaf;
    ctx.beginPath(); ctx.ellipse(x - r * 1.6, y + r * 1.2, r * 1.5, r * 0.6, rand() * Math.PI, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = palette.flowers[Math.floor(rand() * palette.flowers.length)];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.62, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = palette.gold;
    ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.fill();
  }

  // Three medallions
  const R = h * 0.25;
  for (let m = 0; m < 3; m++) {
    const cx = w * (0.2 + 0.3 * m);
    const cy = h * 0.5;
    ctx.fillStyle = palette.medallion;
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.moveTo(cx + Math.cos(a) * R * 0.5 + R * 0.56, cy + Math.sin(a) * R * 0.5);
      ctx.arc(cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5, R * 0.56, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.medallion;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.66, 0, Math.PI * 2); ctx.fill();
    // An emblem: a rank of pipes, tallest in the middle
    ctx.fillStyle = palette.gold;
    for (let k = -2; k <= 2; k++) {
      const ph = R * (0.78 - Math.abs(k) * 0.16);
      const pw = R * 0.11;
      ctx.fillRect(cx + k * R * 0.17 - pw / 2, cy + R * 0.36 - ph, pw, ph);
      ctx.beginPath(); ctx.moveTo(cx + k * R * 0.17 - pw / 2, cy + R * 0.36 - ph); ctx.lineTo(cx + k * R * 0.17, cy + R * 0.36 - ph - pw); ctx.lineTo(cx + k * R * 0.17 + pw / 2, cy + R * 0.36 - ph); ctx.fill();
    }
  }

  // The weave, and age
  ctx.fillStyle = 'rgba(0, 0, 0, 0.11)';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 240, 210, 0.05)';
    ctx.fillRect(rand() * w, rand() * h, 1, 3);
  }
}

const TAPESTRY_PALETTES = [
  { border: '#3a1014', field: '#1d2f46', medallion: '#571920', gold: '#b08a45', leaf: '#3f5b3a', flowers: ['#a34a3f', '#c9b58a', '#7c8fb0'] },
  { border: '#182a3c', field: '#5a1a1f', medallion: '#1e3450', gold: '#b9934c', leaf: '#4c6a45', flowers: ['#c8b890', '#8ea2c2', '#b0704a'] },
  { border: '#3b2a12', field: '#243a2c', medallion: '#5d2a1a', gold: '#b99a58', leaf: '#587a4c', flowers: ['#b0503f', '#d2c296', '#8a7fb0'] },
];

/** A hanging: a plane along the wall from (x0, z0) to (x1, z1), waving a little, with its rod. */
function tapestryGeometry(x0, z0, x1, z1, y0, y1, facing, panels) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ux = (x1 - x0) / len;
  const uz = (z1 - z0) / len;
  const cols = Math.max(8, Math.round(len * 4));
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let j = 0; j <= 1; j++) {
    for (let i = 0; i <= cols; i++) {
      const s = i / cols;
      // Folds, fuller at the foot than at the rod
      const wave = Math.sin(s * len * 4.2) * TAPESTRY_FOLD_DEPTH * (j === 0 ? 1 : 0.25);
      positions.push(x0 + ux * len * s + facing[0] * wave, j === 0 ? y0 : y1, z0 + uz * len * s + facing[1] * wave);
      uvs.push(s * panels, j);
    }
  }
  for (let i = 0; i < cols; i++) {
    const a = i, b = i + 1, c = cols + 1 + i, d = cols + 2 + i;
    indices.push(a, b, d, a, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the carpet and the tapestries for a building of the given layout. Returns the group
 * to add to the scene, the two parts to show and hide, and `dispose()`.
 */
export function buildRoomFurnishings(layout) {
  const plan = furnishingPlan({ length: layout.L, width: layout.W, loftDepth: layout.loftDepth });
  const group = new THREE.Group();
  group.name = 'RoomFurnishings';
  const owned = [];

  // Carpet
  const c = plan.carpet;
  const carpetTexture = canvasTexture(256, 256, paintCarpet);
  carpetTexture.repeat.set((c.x1 - c.x0) / CARPET_TILE_METERS, (c.z1 - c.z0) / CARPET_TILE_METERS);
  const carpetMat = new THREE.MeshStandardMaterial({
    map: carpetTexture, roughness: 1.0, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const carpetGeo = new THREE.PlaneGeometry(c.x1 - c.x0, c.z1 - c.z0);
  carpetGeo.rotateX(-Math.PI * 0.5);
  const carpet = new THREE.Mesh(carpetGeo, carpetMat);
  carpet.position.set((c.x0 + c.x1) * 0.5, CARPET_Y, (c.z0 + c.z1) * 0.5);
  carpet.name = 'furnishing:carpet';
  group.add(carpet);
  owned.push(carpetTexture, carpetMat, carpetGeo);

  // Tapestries: three designs in turn, each run of wall divided into panels
  const tapestries = new THREE.Group();
  tapestries.name = 'furnishing:tapestries';
  const mats = TAPESTRY_PALETTES.map((palette, i) => {
    const texture = canvasTexture(1024, 384, (ctx, w, h) => paintTapestry(ctx, w, h, palette, 101 + i * 37));
    const mat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.96, metalness: 0.0, side: THREE.DoubleSide });
    owned.push(texture, mat);
    return mat;
  });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.6, metalness: 0.4 });
  owned.push(rodMat);
  plan.tapestries.forEach(([x0, z0, x1, z1], i) => {
    const alongZ = Math.abs(z1 - z0) > Math.abs(x1 - x0);
    // Which way is into the room: towards the axis from an aisle or end wall, towards the middle
    // of the arm from one of its side walls
    const facing = alongZ
      ? [-Math.sign(x0), 0]
      : [0, Math.sign((layout.zTranseptStart + layout.zTranseptEnd) * 0.5 - z0)];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const panels = Math.max(1, Math.round(len / TAPESTRY_PANEL_METERS));
    const geo = tapestryGeometry(x0, z0, x1, z1, plan.tapestryY0, plan.tapestryY1, facing, panels);
    const mesh = new THREE.Mesh(geo, mats[i % mats.length]);
    tapestries.add(mesh);
    const rodGeo = new THREE.CylinderGeometry(0.022, 0.022, len + 0.3, 8);
    rodGeo.rotateX(Math.PI * 0.5);
    const rod = new THREE.Mesh(rodGeo, rodMat);
    rod.position.set((x0 + x1) * 0.5, plan.tapestryY1 + 0.01, (z0 + z1) * 0.5);
    rod.rotation.y = alongZ ? 0 : Math.PI * 0.5;
    tapestries.add(rod);
    owned.push(geo, rodGeo);
  });
  group.add(tapestries);

  return {
    group,
    carpet,
    tapestries,
    dispose() {
      for (const item of owned) item.dispose();
    },
  };
}
