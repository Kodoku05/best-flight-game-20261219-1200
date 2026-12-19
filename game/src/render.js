// Software 3D renderer on a 2D canvas: painter's-algorithm terrain mesh,
// water, sky, landmarks, rings and weather. No libraries, no network.
import { WORLD, clamp, lerp } from './config.js';
import { terrainHeight, terrainColour, TREES, HOUSES, TURBINES, BOATS, CLOUDS } from './terrain.js';
import { SKIES, PALETTES } from './missions.js';

export class Camera {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.focal = h * 0.92;
    this.x = 0; this.y = 0; this.z = 0;
    this.yaw = 0; this.pitch = 0; this.roll = 0;
  }

  // world -> camera space; returns null when behind
  project(x, y, z) {
    let dx = x - this.x, dy = y - this.y, dz = z - this.z;
    // forward is (sin yaw, cos yaw); right is (cos yaw, -sin yaw)
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let rx = dx * cy - dz * sy;
    let rz = dx * sy + dz * cy;
    const sp = Math.sin(-this.pitch), cp = Math.cos(-this.pitch);
    let ry = dy * cp - rz * sp;
    rz = dy * sp + rz * cp;
    if (rz < 4) return null;
    const sr = Math.sin(-this.roll), cr = Math.cos(-this.roll);
    const sx = rx * cr - ry * sr;
    const syy = rx * sr + ry * cr;
    return {
      x: this.w / 2 + (sx / rz) * this.focal,
      y: this.h / 2 - (syy / rz) * this.focal,
      z: rz, scale: this.focal / rz,
    };
  }
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255) | 0;
  const g = clamp(((n >> 8) & 255) * f, 0, 255) | 0;
  const b = clamp((n & 255) * f, 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

export function drawSky(ctx, cam, skyKey, time) {
  const sky = SKIES[skyKey];
  const horizon = cam.h / 2 + Math.tan(cam.pitch) * cam.focal * 0.9;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 60));
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.62, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cam.w, cam.h);

  if (sky.stars > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.85 * sky.stars})`;
    for (let i = 0; i < 190; i++) {
      const a = (i * 137.5) % 360, e = ((i * 89.3) % 70) / 100;
      const rel = ((a * Math.PI / 180 - cam.yaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      if (Math.abs(rel) > 1.2) continue;
      const x = cam.w / 2 + rel * cam.focal;
      const y = horizon - e * cam.focal - cam.pitch * cam.focal * 0.4;
      if (y < 0 || y > horizon) continue;
      ctx.globalAlpha = (0.35 + ((i * 37) % 10) / 14) * sky.stars;
      ctx.fillRect(x, y, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }

  // sun (or moon at night) with a soft halo
  const relAz = ((sky.sunAz - cam.yaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  if (Math.abs(relAz) < 1.35) {
    const sx = cam.w / 2 + relAz * cam.focal;
    const sy = horizon - sky.sunAlt * cam.focal * 0.85;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    halo.addColorStop(0, sky.sun);
    halo.addColorStop(0.18, skyKey === 'night' ? 'rgba(200,220,255,0.35)' : 'rgba(255,220,150,0.55)');
    halo.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.beginPath();
    ctx.arc(sx, sy, skyKey === 'night' ? 26 : 34, 0, Math.PI * 2);
    ctx.fillStyle = sky.sun;
    ctx.fill();
    if (skyKey === 'night') {
      ctx.beginPath();
      ctx.arc(sx + 12, sy - 7, 22, 0, Math.PI * 2);
      ctx.fillStyle = sky.top;
      ctx.fill();
    }
  }
  return horizon;
}

export function drawWorld(ctx, cam, view) {
  const { skyKey, time, objectives, nextIdx, crates } = view;
  const sky = SKIES[skyKey];
  const palette = skyKey === 'night' ? PALETTES.night : PALETTES.day;
  const horizon = drawSky(ctx, cam, skyKey, time);

  // sea: one big sheet to the horizon, with moving sparkle bands
  ctx.fillStyle = shade(palette.water, sky.ground);
  ctx.fillRect(0, Math.max(horizon, 0), cam.w, cam.h - Math.max(horizon, 0));
  ctx.strokeStyle = palette.waterHi;
  ctx.globalAlpha = skyKey === 'night' ? 0.25 : 0.4;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const dist = 260 + i * 330;
    const a = cam.project(cam.x + Math.sin(cam.yaw - 0.9) * dist, 0, cam.z + Math.cos(cam.yaw - 0.9) * dist);
    const b = cam.project(cam.x + Math.sin(cam.yaw + 0.9) * dist, 0, cam.z + Math.cos(cam.yaw + 0.9) * dist);
    if (a && b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + Math.sin(time * 1.4 + i * 2.1) * 1.6);
      ctx.lineTo(b.x, b.y + Math.cos(time * 1.2 + i) * 1.6);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // terrain mesh around the camera, far rows first
  const cell = 165, span = 27;
  const cx = Math.round(cam.x / cell) * cell, cz = Math.round(cam.z / cell) * cell;
  const heights = new Map();
  const H = (gx, gz) => {
    const key = gx + ',' + gz;
    if (!heights.has(key)) heights.set(key, terrainHeight(gx, gz));
    return heights.get(key);
  };
  const cells = [];
  for (let i = -span; i < span; i++) {
    for (let j = -span; j < span; j++) {
      const x = cx + i * cell, z = cz + j * cell;
      const dx = x - cam.x, dz = z - cam.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 5600) continue;
      const ahead = dx * Math.sin(cam.yaw) + dz * Math.cos(cam.yaw);
      if (ahead < -700) continue;
      cells.push({ x, z, dist });
    }
  }
  cells.sort((a, b) => b.dist - a.dist);
  for (const c of cells) {
    const h00 = H(c.x, c.z), h10 = H(c.x + cell, c.z);
    const h11 = H(c.x + cell, c.z + cell), h01 = H(c.x, c.z + cell);
    const hMid = (h00 + h10 + h11 + h01) / 4;
    if (hMid < -14) continue;
    const p = [
      cam.project(c.x, h00, c.z), cam.project(c.x + cell, h10, c.z),
      cam.project(c.x + cell, h11, c.z + cell), cam.project(c.x, h01, c.z + cell),
    ];
    if (p.some((q) => !q)) continue;
    const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h11)) / cell;
    const base = terrainColour(c.x + cell / 2, c.z + cell / 2, hMid, slope, palette);
    const light = clamp(0.72 + (h10 - h00) / cell * 0.55 + (h01 - h00) / cell * 0.2, 0.55, 1.22);
    const fog = clamp((c.dist - 2400) / 3400, 0, 0.82);
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    for (let k = 1; k < 4; k++) ctx.lineTo(p[k].x, p[k].y);
    ctx.closePath();
    ctx.fillStyle = shade(base, light * sky.ground);
    ctx.fill();
    if (fog > 0.02) {
      ctx.fillStyle = sky.fog + fog.toFixed(3) + ')';
      ctx.fill();
    }
  }

  drawRunway(ctx, cam, skyKey, time);
  drawObjects(ctx, cam, skyKey, time);
  drawObjectives(ctx, cam, objectives, nextIdx, time, skyKey);
  for (const crate of crates || []) drawCrate(ctx, cam, crate);
  drawClouds(ctx, cam, sky, time);
}

function quad(ctx, cam, pts, fill) {
  const p = pts.map(([x, y, z]) => cam.project(x, y, z));
  if (p.some((q) => !q)) return false;
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  return true;
}

function drawRunway(ctx, cam, skyKey, time) {
  const rw = WORLD.runway;
  const s = Math.sin(rw.heading), c = Math.cos(rw.heading);
  const at = (along, across, up = 0) => [
    rw.x + s * along + c * across, rw.elev + 1.2 + up, rw.z + c * along - s * across,
  ];
  const L = rw.length / 2, W = rw.width / 2;
  // apron, strip, threshold bars, centreline dashes, numbers pad
  quad(ctx, cam, [at(-L - 70, -W - 55), at(L + 70, -W - 55), at(L + 70, W + 55), at(-L - 70, W + 55)],
    skyKey === 'night' ? '#232a33' : '#6f7a72');
  quad(ctx, cam, [at(-L, -W), at(L, -W), at(L, W), at(-L, W)],
    skyKey === 'night' ? '#2c333d' : '#454e57');
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    quad(ctx, cam, [at(i * 95 - 26, -2.2), at(i * 95 + 26, -2.2), at(i * 95 + 26, 2.2), at(i * 95 - 26, 2.2)],
      '#f5f2e4');
  }
  for (const end of [-1, 1]) {
    for (let k = -3; k <= 3; k++) {
      quad(ctx, cam, [
        at(end * (L - 34), k * 6 - 1.8), at(end * (L - 6), k * 6 - 1.8),
        at(end * (L - 6), k * 6 + 1.8), at(end * (L - 34), k * 6 + 1.8)], '#f5f2e4');
    }
  }
  // edge lights — amber, brighter at night, chasing toward the threshold
  for (let i = 0; i <= 16; i++) {
    const along = -L + (i / 16) * rw.length;
    for (const side of [-1, 1]) {
      const p = cam.project(...at(along, side * (W + 7), 2));
      if (!p) continue;
      const chase = (Math.floor(time * 3) + i) % 5 === 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(p.scale * 2.2, 1.2, 5), 0, Math.PI * 2);
      ctx.fillStyle = chase ? '#fff6cf' : (skyKey === 'night' ? '#ffca6a' : '#e8b45a');
      ctx.fill();
    }
  }
  // windsock + hangar + tower beside the strip
  const sock = at(-L + 120, W + 60);
  const sp = cam.project(sock[0], sock[1] + 26, sock[2]);
  const sb = cam.project(sock[0], sock[1], sock[2]);
  if (sp && sb) {
    ctx.strokeStyle = '#dfe6ec'; ctx.lineWidth = Math.max(1, sp.scale);
    ctx.beginPath(); ctx.moveTo(sb.x, sb.y); ctx.lineTo(sp.x, sp.y); ctx.stroke();
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    ctx.lineTo(sp.x + sp.scale * 20, sp.y + sp.scale * (3 + Math.sin(time * 3) * 1.6));
    ctx.lineTo(sp.x, sp.y + sp.scale * 6);
    ctx.closePath(); ctx.fill();
  }
  drawBox(ctx, cam, ...at(60, W + 95), 90, 34, 60, rw.heading, skyKey === 'night' ? '#33404f' : '#8a5a44', '#5d3d2e');
  drawBox(ctx, cam, ...at(-190, W + 85), 26, 74, 26, rw.heading, skyKey === 'night' ? '#3a4656' : '#d8d2c4', '#7a4a38');
}

function drawBox(ctx, cam, x, y, z, w, h, d, rot, wall, roof) {
  const s = Math.sin(rot), c = Math.cos(rot);
  const corner = (a, b, up) => [x + s * a + c * b, y + up, z + c * a - s * b];
  const faces = [
    { pts: [corner(-w / 2, d / 2, 0), corner(w / 2, d / 2, 0), corner(w / 2, d / 2, h), corner(-w / 2, d / 2, h)], f: 1 },
    { pts: [corner(w / 2, -d / 2, 0), corner(-w / 2, -d / 2, 0), corner(-w / 2, -d / 2, h), corner(w / 2, -d / 2, h)], f: 0.78 },
    { pts: [corner(-w / 2, -d / 2, 0), corner(-w / 2, d / 2, 0), corner(-w / 2, d / 2, h), corner(-w / 2, -d / 2, h)], f: 0.88 },
    { pts: [corner(w / 2, d / 2, 0), corner(w / 2, -d / 2, 0), corner(w / 2, -d / 2, h), corner(w / 2, d / 2, h)], f: 0.66 },
  ];
  const withDist = faces.map((fc) => {
    const mid = fc.pts.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4, a[2] + p[2] / 4], [0, 0, 0]);
    return { ...fc, dist: Math.hypot(mid[0] - cam.x, mid[2] - cam.z) };
  }).sort((a, b) => b.dist - a.dist);
  for (const fc of withDist) quad(ctx, cam, fc.pts, shade(wall.startsWith('#') ? wall : '#888888', fc.f));
  quad(ctx, cam, [corner(-w / 2, -d / 2, h), corner(w / 2, -d / 2, h), corner(w / 2, d / 2, h), corner(-w / 2, d / 2, h)], roof);
}

function drawObjects(ctx, cam, skyKey, time) {
  const night = skyKey === 'night';
  // town houses with lit windows at night
  for (const hse of HOUSES) {
    const dist = Math.hypot(hse.x - cam.x, hse.z - cam.z);
    if (dist > 3800) continue;
    const wall = night ? '#2e3745' : (hse.tone < 0.33 ? '#e6d7bd' : hse.tone < 0.66 ? '#d9b48f' : '#c4cdd4');
    const roof = night ? '#1f2733' : (hse.tone < 0.5 ? '#9c4a36' : '#6b4a3a');
    drawBox(ctx, cam, hse.x, hse.y, hse.z, hse.w, hse.hgt, hse.d, hse.rot, wall, roof);
    if (night && dist < 2200) {
      const p = cam.project(hse.x, hse.y + hse.hgt * 0.55, hse.z);
      if (p) {
        ctx.fillStyle = 'rgba(255,205,110,0.95)';
        const s = clamp(p.scale * 3.2, 1, 4.5);
        ctx.fillRect(p.x - s, p.y - s * 0.7, s * 0.8, s);
        ctx.fillRect(p.x + s * 0.4, p.y - s * 0.7, s * 0.8, s);
      }
    }
  }
  // pine trees as layered cones
  for (const t of TREES) {
    const dist = Math.hypot(t.x - cam.x, t.z - cam.z);
    if (dist > 3000) continue;
    const base = cam.project(t.x, t.y, t.z);
    const top = cam.project(t.x, t.y + 30 * t.s, t.z);
    if (!base || !top) continue;
    const wdt = clamp(base.scale * 11 * t.s, 1, 26);
    ctx.fillStyle = night ? '#122619' : (t.hue < 0.5 ? '#2c5c3e' : '#35704a');
    ctx.beginPath();
    ctx.moveTo(base.x - wdt, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(base.x + wdt, base.y);
    ctx.closePath(); ctx.fill();
  }
  // wind turbines with turning blades
  for (const tb of TURBINES) {
    const base = cam.project(tb.x, tb.y, tb.z);
    const hub = cam.project(tb.x, tb.y + 118, tb.z);
    if (!base || !hub) continue;
    ctx.strokeStyle = night ? '#5a6675' : '#eef2f5';
    ctx.lineWidth = clamp(hub.scale * 3, 1, 5);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(hub.x, hub.y); ctx.stroke();
    const r = clamp(hub.scale * 52, 3, 90);
    ctx.lineWidth = clamp(hub.scale * 2.2, 1, 4);
    for (let k = 0; k < 3; k++) {
      const a = time * 1.15 + tb.phase + k * Math.PI * 2 / 3;
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(hub.x + Math.cos(a) * r, hub.y + Math.sin(a) * r);
      ctx.stroke();
    }
  }
  // boats with wakes
  for (const b of BOATS) {
    const p = cam.project(b.x, 2, b.z);
    if (!p) continue;
    const s = clamp(p.scale * 16, 1.5, 30);
    ctx.fillStyle = night ? '#31404f' : (b.tone < 0.5 ? '#f2ede0' : '#c65f4e');
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y);
    ctx.lineTo(p.x + s, p.y);
    ctx.lineTo(p.x + s * 0.55, p.y + s * 0.34);
    ctx.lineTo(p.x - s * 0.55, p.y + s * 0.34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = night ? '#43536a' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - s * 1.15);
    ctx.lineTo(p.x, p.y);
    ctx.lineTo(p.x + s * 0.7, p.y);
    ctx.closePath(); ctx.fill();
  }
  // lighthouse with a sweeping beam at night and dusk
  const lh = WORLD.lighthouse;
  const lhY = Math.max(terrainHeight(lh.x, lh.z), 4);
  for (let i = 0; i < 5; i++) {
    const y0 = lhY + i * 17;
    const a = cam.project(lh.x, y0, lh.z), b = cam.project(lh.x, y0 + 17, lh.z);
    if (!a || !b) continue;
    ctx.fillStyle = i % 2 ? '#f4efe2' : '#c63c30';
    const wdt = clamp(a.scale * (11 - i), 1.5, 26);
    ctx.fillRect(a.x - wdt / 2, b.y, wdt, a.y - b.y + 1);
  }
  const lamp = cam.project(lh.x, lhY + 92, lh.z);
  if (lamp && (night || skyKey === 'dusk' || skyKey === 'sunset' || skyKey === 'storm')) {
    const sweep = Math.sin(time * 0.7) * 0.9;
    const grad = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 130);
    grad.addColorStop(0, 'rgba(255,244,190,0.95)');
    grad.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(lamp.x, lamp.y);
    ctx.lineTo(lamp.x + Math.cos(sweep) * 340, lamp.y + Math.sin(sweep) * 60 - 26);
    ctx.lineTo(lamp.x + Math.cos(sweep) * 340, lamp.y + Math.sin(sweep) * 60 + 26);
    ctx.closePath(); ctx.fill();
  }
}

function drawObjectives(ctx, cam, objectives, nextIdx, time, skyKey) {
  objectives.forEach((o, i) => {
    if (o.done) return;
    const isNext = i === nextIdx;
    if (o.kind === 'ring') {
      // ring plane faces the previous objective so the line of flight reads
      const prev = objectives[i - 1] || { x: o.x - 400, z: o.z - 400 };
      const ang = Math.atan2(o.x - prev.x, o.z - prev.z);
      const px = Math.cos(ang), pz = -Math.sin(ang);
      const pts = [];
      for (let k = 0; k <= 28; k++) {
        const a = k / 28 * Math.PI * 2;
        pts.push(cam.project(
          o.x + px * Math.cos(a) * o.r,
          o.y + Math.sin(a) * o.r,
          o.z + pz * Math.cos(a) * o.r));
      }
      if (pts.some((p) => !p)) return;
      const pulse = isNext ? 1 + Math.sin(time * 4) * 0.25 : 1;
      ctx.beginPath();
      pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.strokeStyle = isNext ? 'rgba(255,196,64,0.28)' : 'rgba(140,200,255,0.16)';
      ctx.lineWidth = clamp(pts[0].scale * 7 * pulse, 2, 26);
      ctx.stroke();
      ctx.beginPath();
      pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.strokeStyle = isNext ? '#ffc440' : 'rgba(170,215,255,0.85)';
      ctx.lineWidth = clamp(pts[0].scale * 2.6 * pulse, 1.2, 9);
      ctx.stroke();
      if (isNext) {
        // light pillar so the next ring is findable from anywhere
        const top = cam.project(o.x, o.y + 900, o.z);
        const bot = cam.project(o.x, Math.max(terrainHeight(o.x, o.z), 0), o.z);
        if (top && bot) {
          const g = ctx.createLinearGradient(0, top.y, 0, bot.y);
          g.addColorStop(0, 'rgba(255,196,64,0)');
          g.addColorStop(0.75, 'rgba(255,196,64,0.10)');
          g.addColorStop(1, 'rgba(255,196,64,0.05)');
          ctx.fillStyle = g;
          const wdt = clamp(bot.scale * 15, 3, 34);
          ctx.fillRect(bot.x - wdt / 2, top.y, wdt, bot.y - top.y);
        }
      }
    } else if (o.kind === 'pad' || o.kind === 'beacon' || o.kind === 'visit') {
      const groundY = o.kind === 'visit' ? terrainHeight(o.x, o.z) : o.y;
      const centre = cam.project(o.x, groundY + 2, o.z);
      if (!centre) return;
      const rPx = clamp(centre.scale * o.r, 4, 320);
      ctx.beginPath();
      ctx.ellipse(centre.x, centre.y, rPx, rPx * 0.34, 0, 0, Math.PI * 2);
      ctx.strokeStyle = isNext ? '#ffc440' : 'rgba(170,215,255,0.7)';
      ctx.lineWidth = isNext ? 3.4 : 2;
      ctx.stroke();
      ctx.fillStyle = isNext ? 'rgba(255,196,64,0.16)' : 'rgba(140,200,255,0.08)';
      ctx.fill();
      if (isNext) {
        const top = cam.project(o.x, groundY + 760, o.z);
        if (top) {
          const g = ctx.createLinearGradient(0, top.y, 0, centre.y);
          g.addColorStop(0, 'rgba(255,196,64,0)');
          g.addColorStop(1, 'rgba(255,196,64,0.22)');
          ctx.fillStyle = g;
          ctx.fillRect(centre.x - 5, top.y, 10, centre.y - top.y);
        }
        ctx.fillStyle = '#ffe9c4';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(o.name || '', centre.x, centre.y - rPx * 0.34 - 10);
      }
    }
  });
}

function drawCrate(ctx, cam, crate) {
  const p = cam.project(crate.x, crate.y, crate.z);
  if (!p) return;
  const s = clamp(p.scale * 7, 2, 26);
  ctx.fillStyle = '#b5814a';
  ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.strokeStyle = '#7a5527';
  ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
  // little parachute canopy
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 1.5, s * 0.95, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.95, p.y - s * 1.5); ctx.lineTo(p.x, p.y - s / 2);
  ctx.moveTo(p.x + s * 0.95, p.y - s * 1.5); ctx.lineTo(p.x, p.y - s / 2);
  ctx.stroke();
}

function drawClouds(ctx, cam, sky, time) {
  for (const cl of CLOUDS) {
    const x = cl.x + Math.sin(time * 0.01 + cl.s) * 60;
    const p = cam.project(x, cl.y, cl.z);
    if (!p) continue;
    const w = clamp(p.scale * cl.s, 8, 460);
    if (p.x < -w || p.x > cam.w + w || p.y < -120 || p.y > cam.h + 60) continue;
    ctx.fillStyle = sky.cloud;
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.42, 0.1, 0.36], [0.42, 0.08, 0.4], [-0.15, -0.16, 0.34], [0.2, -0.13, 0.3]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawRain(ctx, cam, time, intensity) {
  if (!intensity) return;
  ctx.strokeStyle = 'rgba(200,220,240,0.5)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 240; i++) {
    const x = ((i * 173.3 + time * 620) % (cam.w + 80)) - 40;
    const y = ((i * 291.7 + time * 1150) % (cam.h + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
}

export { lerp };
