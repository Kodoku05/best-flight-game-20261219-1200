// Flight HUD: speed and altitude tapes, compass ribbon, mission card,
// minimap, throttle/fuel/hull bars, target marker and warning banners.
import { WORLD, clamp, headingDeg, fmt, wrapAngle } from './config.js';
import { LANDMARKS, terrainHeight } from './terrain.js';

const INK = '#ffe9c4';
const PANEL = 'rgba(8,18,32,0.66)';
const EDGE = 'rgba(255,214,150,0.5)';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.4; ctx.stroke();
}

function tape(ctx, x, y, w, h, value, step, label, unit, warnLow = null) {
  panel(ctx, x, y, w, h, 10);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  const centre = y + h / 2;
  const base = Math.round(value / step) * step;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const yy = centre - (v - value) / step * 34;
    ctx.fillStyle = warnLow !== null && v <= warnLow ? '#ff8a7a' : 'rgba(255,233,196,0.85)';
    ctx.fillText(fmt(v), x + w / 2, yy + 4);
    ctx.fillRect(x + 6, yy - 1, 12, 2);
    ctx.fillRect(x + w - 18, yy - 1, 12, 2);
  }
  ctx.restore();
  // current value bug
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.roundRect(x - 4, centre - 16, w + 8, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmt(value), x + w / 2, centre + 7);
  ctx.fillStyle = INK;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y - 8);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,233,196,0.75)';
  ctx.fillText(unit, x + w / 2, y + h + 16);
}

function compass(ctx, w, heading) {
  const cw = 430, x = w / 2 - cw / 2, y = 14;
  panel(ctx, x, y, cw, 46, 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, cw, 46, 12); ctx.clip();
  const deg = headingDeg(heading);
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const card = ((Math.round(deg / 5) * 5 + d) % 360 + 360) % 360;
    const xx = w / 2 + (card - deg + (card - deg > 180 ? -360 : card - deg < -180 ? 360 : 0)) * 3.4;
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    if (names[card]) {
      ctx.fillStyle = card === 0 ? '#ff8a7a' : INK;
      ctx.font = '800 17px system-ui, sans-serif';
      ctx.fillText(names[card], xx, y + 30);
    } else if (card % 30 === 0) {
      ctx.fillStyle = 'rgba(255,233,196,0.8)';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(String(card / 10).padStart(2, '0'), xx, y + 29);
    } else {
      ctx.fillStyle = 'rgba(255,233,196,0.55)';
      ctx.fillRect(xx - 1, y + 26, 2, 9);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffc440';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 9, y + 46);
  ctx.lineTo(w / 2 + 9, y + 46);
  ctx.lineTo(w / 2, y + 58);
  ctx.closePath(); ctx.fill();
  panel(ctx, w / 2 - 42, y + 58, 84, 30, 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${fmt(deg).padStart(3, '0')}°`, w / 2, y + 79);
}

function bar(ctx, x, y, w, label, frac, colour, text) {
  ctx.fillStyle = INK;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * clamp(frac, 0, 1)), 13, 6); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 5);
}

function minimap(ctx, x, y, size, f, objective) {
  panel(ctx, x, y, size, size, 14);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 14); ctx.clip();
  ctx.fillStyle = '#14486e';
  ctx.fillRect(x, y, size, size);
  const toMap = (wx, wz) => [
    x + size / 2 + wx / 11800 * size,
    y + size / 2 - wz / 11800 * size,
  ];
  // island silhouette
  ctx.fillStyle = '#3d7a44';
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.22) {
    const r = 4700 + Math.sin(a * 3 + 1) * 420 + Math.cos(a * 5) * 260;
    const [mx, my] = toMap(Math.cos(a) * r, Math.sin(a) * r);
    a === 0 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c5c3e';
  const [hx, hy] = toMap(1900, -1700);
  ctx.beginPath(); ctx.arc(hx, hy, size * 0.13, 0, Math.PI * 2); ctx.fill();
  // runway
  const [rx, ry] = toMap(WORLD.runway.x, WORLD.runway.z);
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(-WORLD.runway.heading);
  ctx.fillStyle = '#f5f2e4';
  ctx.fillRect(-2, -size * 0.045, 4, size * 0.09);
  ctx.restore();
  // landmarks
  ctx.fillStyle = 'rgba(255,233,196,0.9)';
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const [lx, ly] = toMap(lm.x, lm.z);
    ctx.beginPath(); ctx.arc(lx, ly, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // objective + dashed course line
  if (objective) {
    const [ox, oy] = toMap(objective.x, objective.z);
    const [px, py] = toMap(f.x, f.z);
    ctx.strokeStyle = 'rgba(255,196,64,0.85)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ox, oy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffc440';
    ctx.beginPath(); ctx.arc(ox, oy, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // own ship arrow
  const [px, py] = toMap(f.x, f.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(f.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER ISLAND', x + 10, y + 17);
  ctx.textAlign = 'right';
  ctx.fillText('N ↑', x + size - 10, y + 17);
}

export function drawHud(ctx, w, h, view) {
  const { f, mission, objective, objIndex, objTotal, score, combo, message, warn, cockpit } = view;
  const knots = f.speed * 1.944;
  const feet = f.y * 3.281;
  const agl = Math.max(0, (f.y - Math.max(terrainHeight(f.x, f.z), 0)) * 3.281);

  if (!cockpit) {
    tape(ctx, 26, h * 0.40, 86, 216, knots, 20, 'SPEED', 'knots', 60);
    tape(ctx, w - 112, h * 0.40, 86, 216, feet, 200, 'ALTITUDE', 'feet');
  }
  compass(ctx, w, f.heading);

  // mission card
  panel(ctx, 18, 14, 342, 118, 14);
  ctx.fillStyle = '#ffc440';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(mission.name.toUpperCase(), 34, 42);
  ctx.fillStyle = INK;
  ctx.font = '600 14.5px system-ui, sans-serif';
  const objText = objective
    ? objectiveLabel(objective, objIndex, objTotal)
    : 'All objectives complete';
  ctx.fillText(objText, 34, 68);
  if (objective) {
    const dist = Math.hypot(objective.x - f.x, objective.z - f.z);
    ctx.fillStyle = 'rgba(255,233,196,0.85)';
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillText(`Target ${dist >= 1000 ? (dist / 1000).toFixed(2) + ' km' : fmt(dist) + ' m'} · ` +
      `score ${fmt(score)}${combo > 1 ? ` · combo ×${combo}` : ''}`, 34, 92);
    // objective pips
    for (let i = 0; i < objTotal; i++) {
      ctx.fillStyle = i < objIndex ? '#30d158' : i === objIndex ? '#ffc440' : 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(42 + i * 21, 114, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (!cockpit) minimap(ctx, w - 196, 104, 178, f, objective);

  // lower-left systems (the cockpit panel carries these instead)
  if (!cockpit) {
  panel(ctx, 18, h - 148, 252, 130, 14);
  bar(ctx, 34, h - 108, 220, 'THROTTLE', f.throttle, '#e4572e', `${fmt(f.throttle * 100)}%`);
  bar(ctx, 34, h - 72, 220, 'FUEL', f.fuel / 100, f.fuel < 20 ? '#ff3b30' : '#ffc440', `${fmt(f.fuel)}%`);
  bar(ctx, 34, h - 36, 220, 'HULL', f.hull / 100, f.hull < 35 ? '#ff3b30' : '#30d158', `${fmt(f.hull)}%`);

  // lower-right flight data
  panel(ctx, w - 270, h - 148, 252, 130, 14);
  ctx.fillStyle = INK;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const rows = [
    ['VERT SPEED', `${f.vy >= 0 ? '+' : ''}${fmt(f.vy * 196.85)} fpm`],
    ['AGL', `${fmt(agl)} ft`],
    ['GEAR / FLAPS', `${f.gear ? 'DOWN' : 'UP'} / ${f.flaps ? 'SET' : 'UP'}`],
    ['TIME', mission.timeLimit
      ? `${fmt(Math.max(0, mission.timeLimit - f.time))} s left`
      : `${fmt(f.time)} s`],
  ];
  rows.forEach(([k, v], i) => {
    ctx.fillStyle = 'rgba(255,233,196,0.72)';
    ctx.fillText(k, w - 252, h - 112 + i * 30);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(v, w - 36, h - 112 + i * 30);
    ctx.textAlign = 'left';
  });

  }

  // centre reticle + flight-path marker
  ctx.strokeStyle = 'rgba(255,233,196,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 15, 0, Math.PI * 2);
  ctx.moveTo(w / 2 - 34, h / 2); ctx.lineTo(w / 2 - 19, h / 2);
  ctx.moveTo(w / 2 + 19, h / 2); ctx.lineTo(w / 2 + 34, h / 2);
  ctx.stroke();

  // off-screen target arrow
  if (objective) {
    const bearing = Math.atan2(objective.x - f.x, objective.z - f.z);
    const rel = wrapAngle(bearing - f.heading);
    if (Math.abs(rel) > 0.55) {
      const ax = w / 2 + Math.sin(rel) * w * 0.36;
      const ay = h * 0.30;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(rel);
      ctx.fillStyle = '#ffc440';
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = INK;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TARGET', ax, ay + 34);
    }
  }

  if (message) {
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(message).width;
    panel(ctx, w / 2 - tw / 2 - 26, h * 0.175, tw + 52, 52, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(message, w / 2, h * 0.175 + 36);
  }
  if (warn) {
    const flash = Math.floor(performance.now() / 380) % 2 === 0;
    if (flash) {
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(warn).width;
      ctx.fillStyle = 'rgba(160,24,16,0.82)';
      ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 24, h * 0.245, tw + 48, 44, 12); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(warn, w / 2, h * 0.245 + 30);
    }
  }
}

export function objectiveLabel(o, i, total) {
  const n = `${i + 1}/${total}`;
  switch (o.kind) {
    case 'ring': return `◎ Ring ${n} — thread the gold hoop`;
    case 'pad': return `✉ Drop ${n} — ${o.name} (Space)`;
    case 'beacon': return `⚠ Rescue ${n} — ${o.name}`;
    case 'visit': return `✈ Landmark ${n} — ${o.name}`;
    case 'land': return `🛬 Land at ${o.name} — gear G, flaps F`;
    default: return `Objective ${n}`;
  }
}
