// The courier plane "Emberwing": a cream-and-ember high-wing taildragger,
// drawn in chase view with banking, prop blur, nav lights and gear; and a
// cockpit view with six lit gauges, a moving yoke and the nose over the panel.
import { clamp, headingDeg, fmt } from './config.js';

export function drawChasePlane(ctx, w, h, f, time, particles) {
  const cx = w / 2;
  const cy = h * 0.62 - f.pitch * h * 0.16;
  const s = h / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-f.bank * 0.82);
  ctx.scale(s, s);

  // contrail / exhaust puffs behind the tail
  if (particles) {
    for (const p of particles) {
      ctx.globalAlpha = p.life * 0.35;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const cream = '#f6ead2', ember = '#e4572e', dark = '#33404f', glass = '#9fd4e8';

  // main wing (behind fuselage), slight dihedral, ember tips
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.moveTo(-252, -6); ctx.lineTo(-30, -26); ctx.lineTo(30, -26); ctx.lineTo(252, -6);
  ctx.lineTo(246, 14); ctx.lineTo(28, 2); ctx.lineTo(-28, 2); ctx.lineTo(-246, 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = ember;
  ctx.beginPath();
  ctx.moveTo(-252, -6); ctx.lineTo(-196, -12); ctx.lineTo(-194, 10); ctx.lineTo(-246, 14);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(252, -6); ctx.lineTo(196, -12); ctx.lineTo(194, 10); ctx.lineTo(246, 14);
  ctx.closePath(); ctx.fill();
  // ailerons deflect with bank
  ctx.fillStyle = '#e2d3b4';
  const ail = clamp(f.bank, -1, 1) * 10;
  ctx.fillRect(-238, 12 + ail, 92, 7);
  ctx.fillRect(146, 12 - ail, 92, 7);
  // flaps
  if (f.flaps) { ctx.fillStyle = '#d8c8a4'; ctx.fillRect(-120, 10, 74, 12); ctx.fillRect(46, 10, 74, 12); }

  // tailplane + fin with the ember stripe
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.moveTo(-104, 52); ctx.lineTo(104, 52); ctx.lineTo(92, 68); ctx.lineTo(-92, 68);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = ember;
  ctx.beginPath();
  ctx.moveTo(-7, 6); ctx.lineTo(9, 2); ctx.lineTo(15, 62); ctx.lineTo(-13, 62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EW-7', 1, 44);

  // fuselage, tapering to the tail
  const body = ctx.createLinearGradient(-40, 0, 40, 0);
  body.addColorStop(0, '#d9c9a8'); body.addColorStop(0.5, cream); body.addColorStop(1, '#c9b48c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-34, -34);
  ctx.quadraticCurveTo(-40, 18, -16, 58);
  ctx.lineTo(16, 58);
  ctx.quadraticCurveTo(40, 18, 34, -34);
  ctx.quadraticCurveTo(0, -48, -34, -34);
  ctx.closePath(); ctx.fill();
  // ember cheatline
  ctx.fillStyle = ember;
  ctx.beginPath();
  ctx.moveTo(-36, 6); ctx.lineTo(36, 6); ctx.lineTo(30, 20); ctx.lineTo(-30, 20);
  ctx.closePath(); ctx.fill();
  // canopy with pilot silhouette and sun glint
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -26, 25, 21, 0, Math.PI, 0);
  ctx.quadraticCurveTo(24, -6, 12, -2);
  ctx.lineTo(-12, -2);
  ctx.quadraticCurveTo(-24, -6, -25, -26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(40,52,66,0.85)';
  ctx.beginPath(); ctx.arc(0, -22, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-8, -15, 16, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-11, -34, 7, 4, -0.6, 0, Math.PI * 2); ctx.fill();

  // wing struts
  ctx.strokeStyle = dark; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-24, 22); ctx.lineTo(-128, -8);
  ctx.moveTo(24, 22); ctx.lineTo(128, -8);
  ctx.stroke();

  // landing gear with spats
  if (f.gear) {
    ctx.strokeStyle = dark; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-18, 30); ctx.lineTo(-52, 74);
    ctx.moveTo(18, 30); ctx.lineTo(52, 74);
    ctx.moveTo(0, 56); ctx.lineTo(0, 84);
    ctx.stroke();
    for (const gx of [-56, 56]) {
      ctx.fillStyle = ember;
      ctx.beginPath(); ctx.ellipse(gx, 78, 13, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1d242e';
      ctx.beginPath(); ctx.ellipse(gx, 88, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#1d242e';
    ctx.beginPath(); ctx.ellipse(0, 88, 6, 7, 0, 0, Math.PI * 2); ctx.fill();
  }

  // navigation lights: red left, green right, white tail strobe
  const blink = (time % 1.2) < 0.12;
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath(); ctx.arc(-250, 2, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#30d158';
  ctx.beginPath(); ctx.arc(250, 2, 5, 0, Math.PI * 2); ctx.fill();
  if (blink) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 64, 7, 0, Math.PI * 2); ctx.fill();
    const halo = ctx.createRadialGradient(0, 64, 2, 0, 64, 42);
    halo.addColorStop(0, 'rgba(255,255,255,0.8)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-44, 20, 88, 88);
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value, min, max, unit, warnAt = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#101820'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#c8a86a'; ctx.stroke();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  for (let i = 0; i <= 10; i++) {
    const a = a0 + (a1 - a0) * i / 10;
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.82;
    ctx.strokeStyle = warnAt !== null && min + (max - min) * i / 10 >= warnAt ? '#ff6b5e' : '#e8e2d2';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const frac = clamp((value - min) / (max - min), 0, 1);
  const na = a0 + (a1 - a0) * frac;
  ctx.strokeStyle = '#ffb340'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(Math.cos(na) * -r * 0.16, Math.sin(na) * -r * 0.16);
  ctx.lineTo(Math.cos(na) * r * 0.8, Math.sin(na) * r * 0.8);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#e8e2d2'; ctx.fill();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = `700 ${Math.max(10, r * 0.26)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, r * 0.52);
  ctx.font = `600 ${Math.max(9, r * 0.22)}px system-ui, sans-serif`;
  ctx.fillStyle = '#9fd4e8';
  ctx.fillText(unit, 0, r * 0.78);
  ctx.restore();
}

function horizonGauge(ctx, x, y, r, pitch, bank) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
  ctx.rotate(-bank);
  const off = pitch * r * 1.5;
  ctx.fillStyle = '#3f7fbf';
  ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a5a36';
  ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, off); ctx.lineTo(r * 1.6, off); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6;
  for (const d of [-0.5, -0.25, 0.25, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, off + d * r);
    ctx.lineTo(r * 0.34, off + d * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#ffb340'; ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.62, 0); ctx.lineTo(-r * 0.2, 0); ctx.lineTo(0, r * 0.14);
  ctx.lineTo(r * 0.2, 0); ctx.lineTo(r * 0.62, 0);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.lineWidth = 3; ctx.strokeStyle = '#c8a86a'; ctx.stroke();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = `700 ${Math.max(10, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('HORIZON', 0, r * 1.22);
  ctx.restore();
}

export function drawCockpit(ctx, w, h, f, time) {
  const s = h / 720;
  // nose and spinning prop over the glareshield
  ctx.save();
  ctx.translate(w / 2, h * 0.70);
  ctx.rotate(-f.bank * 0.35);
  ctx.fillStyle = 'rgba(246,234,210,0.96)';
  ctx.beginPath();
  ctx.moveTo(-96 * s, 52 * s);
  ctx.quadraticCurveTo(-56 * s, -34 * s, 0, -44 * s);
  ctx.quadraticCurveTo(56 * s, -34 * s, 96 * s, 52 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(-96 * s, 28 * s, 192 * s, 14 * s);
  const propR = 96 * s;
  ctx.strokeStyle = 'rgba(30,36,46,0.35)';
  ctx.lineWidth = 10 * s;
  ctx.beginPath(); ctx.arc(0, -40 * s, propR, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(30,36,46,0.75)';
  ctx.lineWidth = 7 * s;
  const pa = time * 46;
  ctx.beginPath();
  ctx.moveTo(Math.cos(pa) * -propR, -40 * s + Math.sin(pa) * -propR * 0.24);
  ctx.lineTo(Math.cos(pa) * propR, -40 * s + Math.sin(pa) * propR * 0.24);
  ctx.stroke();
  ctx.restore();

  // windshield frame
  ctx.strokeStyle = 'rgba(24,32,42,0.92)';
  ctx.lineWidth = 26 * s;
  ctx.beginPath();
  ctx.moveTo(-10, h * 0.72);
  ctx.quadraticCurveTo(w * 0.16, h * 0.08, w * 0.5, h * 0.045);
  ctx.quadraticCurveTo(w * 0.84, h * 0.08, w + 10, h * 0.72);
  ctx.stroke();
  ctx.lineWidth = 13 * s;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.045);
  ctx.lineTo(w * 0.5, h * 0.30);
  ctx.stroke();

  // instrument panel
  const panelY = h * 0.735;
  const panel = ctx.createLinearGradient(0, panelY, 0, h);
  panel.addColorStop(0, '#2b3542');
  panel.addColorStop(1, '#141c26');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, panelY + 34 * s);
  ctx.quadraticCurveTo(w / 2, panelY - 44 * s, w, panelY + 34 * s);
  ctx.lineTo(w, h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c8a86a'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, panelY + 34 * s);
  ctx.quadraticCurveTo(w / 2, panelY - 44 * s, w, panelY + 34 * s);
  ctx.stroke();

  const gy = panelY + 86 * s;
  const r = 52 * s;
  const knots = f.speed * 1.944;
  gauge(ctx, w * 0.205, gy, r, 'AIRSPEED', knots, 0, 240, `${fmt(knots)} kt`, 200);
  horizonGauge(ctx, w * 0.335, gy, r, f.pitch, f.bank);
  gauge(ctx, w * 0.465, gy, r, 'ALTITUDE', f.y * 3.281 / 100, 0, 90, `${fmt(f.y * 3.281)} ft`);
  gauge(ctx, w * 0.595, gy, r, 'HEADING', headingDeg(f.heading), 0, 360, `${fmt(headingDeg(f.heading))}°`);
  gauge(ctx, w * 0.715, gy, r * 0.82, 'VERT SPEED', f.vy * 196.85 / 100, -20, 20, `${fmt(f.vy * 196.85)} fpm`);
  gauge(ctx, w * 0.815, gy, r * 0.82, 'FUEL', f.fuel, 0, 100, `${fmt(f.fuel)}%`, 101);

  // annunciators: gear, flaps, stall, boost
  const lamps = [
    ['GEAR', f.gear, '#30d158'], ['FLAPS', f.flaps, '#ffd60a'],
    ['STALL', f.stalled, '#ff3b30'], ['BOOST', f.boost, '#ff9500'],
  ];
  lamps.forEach(([label, on, colour], i) => {
    const x = w * 0.115 + i * 86 * s, y = panelY + 168 * s;
    ctx.fillStyle = on ? colour : 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, y, 76 * s, 24 * s, 6 * s);
    ctx.fill();
    ctx.fillStyle = on ? '#101820' : 'rgba(255,255,255,0.45)';
    ctx.font = `700 ${13 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 38 * s, y + 17 * s);
  });

  // yoke, turning with bank and pushing with pitch
  ctx.save();
  ctx.translate(w * 0.5, h * 0.965 + f.pitch * 26 * s);
  ctx.rotate(-f.bank * 0.7);
  ctx.strokeStyle = '#10161f';
  ctx.lineWidth = 15 * s;
  ctx.beginPath();
  ctx.arc(0, 0, 74 * s, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.lineWidth = 12 * s;
  ctx.beginPath();
  ctx.moveTo(0, -18 * s); ctx.lineTo(0, 58 * s);
  ctx.stroke();
  ctx.fillStyle = '#c8a86a';
  ctx.beginPath(); ctx.arc(0, -14 * s, 15 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#101820';
  ctx.font = `700 ${13 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EW', 0, -9 * s);
  ctx.restore();

  // throttle quadrant
  const tx = w * 0.915, ty = panelY + 60 * s;
  ctx.fillStyle = '#101820';
  ctx.beginPath(); ctx.roundRect(tx - 26 * s, ty, 52 * s, 128 * s, 10 * s); ctx.fill();
  ctx.strokeStyle = '#c8a86a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = `700 ${12 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('THR', tx, ty + 20 * s);
  ctx.fillStyle = '#e4572e';
  const leverY = ty + 112 * s - f.throttle * 76 * s;
  ctx.beginPath(); ctx.roundRect(tx - 19 * s, leverY, 38 * s, 17 * s, 7 * s); ctx.fill();
  ctx.strokeStyle = '#d8d2c4'; ctx.lineWidth = 4 * s;
  ctx.beginPath(); ctx.moveTo(tx, ty + 112 * s); ctx.lineTo(tx, leverY + 8 * s); ctx.stroke();
}
