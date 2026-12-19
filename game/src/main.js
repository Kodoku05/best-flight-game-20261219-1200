// EMBERWING — Coast Courier. Game state, mission logic, cameras, menus,
// debriefs and the deterministic screenshot scenes (?shot=cover|cockpit|
// canyon|menu). Everything runs from static files; no network requests.
import { WORLD, KEYS_HELP, clamp, fmt } from './config.js';
import { MISSIONS } from './missions.js';
import { terrainHeight } from './terrain.js';
import { newFlight, stepFlight, landingGrade } from './physics.js';
import { Camera, drawWorld, drawRain } from './render.js';
import { drawChasePlane, drawCockpit } from './aircraft.js';
import { drawHud, objectiveLabel } from './hud.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const G = {
  state: 'menu',           // menu | flying | paused | debrief
  missionIdx: 0,
  mission: MISSIONS[0],
  objectives: [],
  objIndex: 0,
  f: null,
  camera: 'chase',         // chase | cockpit | tower
  score: 0, combo: 0, bestCombo: 0,
  crates: [], crateStock: 0,
  particles: [],
  message: '', messageUntil: 0,
  result: null,
  menuHover: -1,
  time: 0,
  thunderAt: 0,
  prevGear: false,
  shotMode: Boolean(shot),
};

function startMission(idx) {
  G.missionIdx = idx;
  G.mission = MISSIONS[idx];
  G.objectives = G.mission.objectives.map((o) => ({ ...o, done: false }));
  G.objIndex = 0;
  G.f = newFlight(G.mission);
  G.score = 0; G.combo = 0; G.bestCombo = 0;
  G.crates = [];
  G.crateStock = G.objectives.filter((o) => o.kind === 'pad').length + 2;
  G.particles = [];
  G.result = null;
  G.state = 'flying';
  G.camera = 'chase';
  say(`${G.mission.name} — good hunting, courier`);
  sound.ensure();
  sound.click();
}

function say(text, seconds = 3.2) {
  G.message = text;
  G.messageUntil = G.time + seconds;
}

function currentObjective() {
  return G.objectives[G.objIndex] || null;
}

function completeObjective(points, text) {
  const o = currentObjective();
  if (o) o.done = true;
  G.objIndex++;
  G.combo++;
  G.bestCombo = Math.max(G.bestCombo, G.combo);
  const gained = Math.round(points * (1 + (G.combo - 1) * 0.25));
  G.score += gained;
  say(`${text}  +${fmt(gained)}`);
  if (G.objIndex >= G.objectives.length) finishMission(true);
}

function finishMission(won, reason = '') {
  const f = G.f;
  let landing = null;
  if (f.touch && f.landed) {
    landing = landingGrade(f.touch);
    G.score += landing.score * 4;
  }
  const timeBonus = won && G.mission.timeLimit
    ? Math.max(0, Math.round((G.mission.timeLimit - f.time) * 2)) : 0;
  G.score += timeBonus;
  const maxScore = G.objectives.length * 1250 + 800;
  const frac = clamp(G.score / maxScore, 0, 1);
  const stars = !won ? 0 : frac > 0.72 ? 3 : frac > 0.45 ? 2 : 1;
  G.result = { won, reason, landing, timeBonus, stars, score: G.score };
  G.state = 'debrief';
  sound.quiet();
  if (won) sound.fanfare();
}

function dropCrate() {
  if (G.state !== 'flying' || G.crateStock <= 0) return;
  const f = G.f;
  G.crateStock--;
  G.crates.push({
    x: f.x, y: f.y - 3, z: f.z,
    vx: Math.sin(f.heading) * f.speed * 0.82,
    vz: Math.cos(f.heading) * f.speed * 0.82,
    vy: f.vy * 0.5, landed: false,
  });
  sound.drop();
  say(`Crate away — ${G.crateStock} left in the hold`, 1.8);
}

function updateCrates(dt) {
  const o = currentObjective();
  for (const c of G.crates) {
    if (c.landed) continue;
    c.vy = Math.max(c.vy - 9.8 * dt, -7.5);   // parachute terminal sink
    c.vx *= (1 - dt * 0.55); c.vz *= (1 - dt * 0.55);
    c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
    const ground = Math.max(terrainHeight(c.x, c.z), 0);
    if (c.y <= ground + 1) {
      c.y = ground + 1;
      c.landed = true;
      if (o && o.kind === 'pad') {
        const dist = Math.hypot(c.x - o.x, c.z - o.z);
        if (dist <= o.r) {
          sound.crateHit(true);
          completeObjective(1000 - dist * 4, `Mail delivered to ${o.name}`);
        } else {
          sound.crateHit(false);
          G.combo = 0;
          say(`Crate missed ${o.name} by ${fmt(dist - o.r)} m`, 2.6);
        }
      }
    }
  }
}

function updateObjectives() {
  const o = currentObjective();
  const f = G.f;
  if (!o) return;
  const dist2d = Math.hypot(f.x - o.x, f.z - o.z);
  if (o.kind === 'ring') {
    const dist3d = Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z);
    if (dist3d < o.r * 0.92) {
      sound.ring(G.combo);
      const centred = 1 - dist3d / o.r;
      completeObjective(700 + centred * 500, centred > 0.72 ? 'Dead centre!' : 'Ring threaded');
    }
  } else if (o.kind === 'beacon' || o.kind === 'visit') {
    if (dist2d < o.r && Math.abs(f.y - o.y) < 320) {
      sound.ring(G.combo);
      completeObjective(800, o.kind === 'beacon' ? `${o.name} — supplies away!` : `${o.name} buzzed`);
    }
  } else if (o.kind === 'land' && f.landed) {
    const grade = landingGrade(f.touch);
    sound.touchdown(grade.score >= 55);
    completeObjective(600 + grade.score * 6, `Touchdown — ${grade.label}`);
  }
}

function update(dt) {
  G.time += dt;
  if (G.state !== 'flying') return;
  const f = G.f;
  const controls = input.controls();
  const env = { wind: G.mission.wind, windDir: 0.8, rain: G.mission.rain };
  const wasAirborne = !f.onGround;
  stepFlight(f, controls, env, dt);
  if (wasAirborne && f.onGround && !f.landed) sound.touchdown(-f.vy < 3);
  updateCrates(dt);
  updateObjectives();

  // exhaust / contrail particles in chase view
  if (G.camera === 'chase' && f.speed > 30) {
    G.particles.push({
      x: (Math.random() - 0.5) * 26, y: 58 + Math.random() * 8,
      r: 3 + Math.random() * 4, life: 1,
    });
  }
  for (const p of G.particles) { p.y += dt * 130; p.r += dt * 16; p.life -= dt * 1.5; }
  G.particles = G.particles.filter((p) => p.life > 0).slice(-42);

  sound.flight(f.throttle, f.speed, f.stalled, G.mission.rain);
  if (G.mission.rain && G.time > G.thunderAt) {
    G.thunderAt = G.time + 6 + Math.random() * 9;
    sound.thunder();
  }

  if (f.crashed) {
    sound.crash();
    finishMission(false, 'The Emberwing came down hard. The island keeps her secrets — and your mail.');
  } else if (f.landed && currentObjective()?.kind !== 'land' && G.objIndex < G.objectives.length) {
    // landed early with objectives left: allow take-off again, no penalty
    if (f.throttle > 0.75 && f.speed > 30) { f.landed = false; f.onGround = false; }
  }
  if (G.mission.timeLimit && f.time > G.mission.timeLimit && G.state === 'flying') {
    finishMission(false, 'Out of daylight. The remaining stops will have to wait for tomorrow.');
  }
  if (f.fuel <= 0 && f.speed < 26 && f.y - Math.max(terrainHeight(f.x, f.z), 0) < 60 && G.state === 'flying') {
    say('Tanks dry — glide her in, courier', 2.4);
  }
}

function warningText() {
  const f = G.f;
  if (!f || G.state !== 'flying') return '';
  const agl = f.y - Math.max(terrainHeight(f.x, f.z), 0);
  if (f.stalled) return '⚠ STALL — nose down, add power';
  const o = currentObjective();
  if (o?.kind === 'land' && agl < 260 && !f.gear) return '⚠ GEAR UP — press G before touchdown';
  if (agl < 55 && f.vy < -7) return '⚠ SINK RATE — pull up';
  if (f.fuel < 12) return '⚠ FUEL LOW';
  if (f.hull < 35) return '⚠ HULL DAMAGE — land soon';
  return '';
}

function placeCamera(cam) {
  const f = G.f;
  if (G.camera === 'cockpit') {
    cam.x = f.x; cam.y = f.y + 2.4; cam.z = f.z;
    cam.yaw = f.heading; cam.pitch = f.pitch * 0.92; cam.roll = f.bank * 0.92;
  } else if (G.camera === 'tower') {
    cam.x = WORLD.runway.x + 320; cam.y = WORLD.runway.elev + 150; cam.z = WORLD.runway.z + 320;
    cam.yaw = Math.atan2(f.x - cam.x, f.z - cam.z);
    cam.pitch = clamp(Math.atan2(f.y - cam.y, Math.hypot(f.x - cam.x, f.z - cam.z)), -0.4, 0.6);
    cam.roll = 0;
  } else {
    const back = 46, up = 13;
    cam.x = f.x - Math.sin(f.heading) * back;
    cam.z = f.z - Math.cos(f.heading) * back;
    cam.y = f.y + up - f.pitch * 16;
    cam.yaw = f.heading;
    cam.pitch = f.pitch * 0.55 - 0.10;
    cam.roll = f.bank * 0.55;
  }
}

function drawFlight(w, h) {
  const cam = new Camera(w, h);
  placeCamera(cam);
  drawWorld(ctx, cam, {
    skyKey: G.mission.sky, time: G.time,
    objectives: G.objectives, nextIdx: G.objIndex, crates: G.crates,
  });
  // ground shadow of the plane
  if (G.camera === 'chase') {
    const f = G.f;
    const ground = Math.max(terrainHeight(f.x, f.z), 0);
    const sp = cam.project(f.x, ground + 1, f.z);
    if (sp) {
      const agl = clamp(f.y - ground, 0, 900);
      ctx.fillStyle = `rgba(10,20,16,${0.34 * (1 - agl / 1000)})`;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, clamp(sp.scale * 30, 4, 90), clamp(sp.scale * 8, 2, 24), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawChasePlane(ctx, w, h, f, G.time, G.particles);
  } else if (G.camera === 'cockpit') {
    drawCockpit(ctx, w, h, G.f, G.time);
  }
  drawRain(ctx, cam, G.time, G.mission.rain);
  drawHud(ctx, w, h, {
    f: G.f, mission: G.mission, objective: currentObjective(),
    objIndex: G.objIndex, objTotal: G.objectives.length,
    score: G.score, combo: G.combo,
    message: G.time < G.messageUntil ? G.message : '',
    warn: warningText(), cockpit: G.camera === 'cockpit',
  });
  if (G.state === 'paused') overlay(w, h, 'PAUSED', 'P to resume · M sound · ☰ missions');
}

function overlay(w, h, title, sub) {
  ctx.fillStyle = 'rgba(6,12,22,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, w / 2, h * 0.46);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText(sub, w / 2, h * 0.46 + 44);
}

function drawMenu(w, h) {
  // live backdrop: dawn over the coast, plane parked in the frame
  if (!G.f) {
    G.mission = MISSIONS[0];
    G.objectives = G.mission.objectives.map((o) => ({ ...o, done: false }));
    G.f = newFlight(G.mission);
    G.f.x = -1500; G.f.z = 1500; G.f.y = 430; G.f.heading = 0.95; G.f.bank = 0.24; G.f.pitch = 0.05;
    G.f.speed = 64; G.f.gear = false;
  }
  drawFlightBackdrop(w, h);
  ctx.fillStyle = 'rgba(6,12,22,0.42)';
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc440';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('E M B E R   I S L A N D   A I R   M A I L', w / 2, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillText('EMBERWING', w / 2, 140);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('Coast Courier — six sorties over one island: rings, mail, canyon, night, storm', w / 2, 176);

  const cardW = 372, cardH = 128, gap = 18;
  const x0 = w / 2 - (cardW * 3 + gap * 2) / 2, y0 = 208;
  MISSIONS.forEach((m, i) => {
    const x = x0 + (i % 3) * (cardW + gap);
    const y = y0 + Math.floor(i / 3) * (cardH + gap);
    const hover = G.menuHover === i;
    ctx.fillStyle = hover ? 'rgba(52,84,120,0.92)' : 'rgba(10,22,38,0.82)';
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 16); ctx.fill();
    ctx.strokeStyle = hover ? '#ffc440' : 'rgba(255,214,150,0.45)';
    ctx.lineWidth = hover ? 2.6 : 1.4;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffc440';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(m.icon, x + 20, y + 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(m.name, x + 62, y + 42);
    ctx.fillStyle = 'rgba(255,233,196,0.92)';
    ctx.font = '500 14.5px system-ui, sans-serif';
    wrapText(m.brief, x + 20, y + 70, cardW - 40, 19, 2);
    ctx.fillStyle = '#9fd4e8';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(m.detail, x + 20, y + cardH - 14);
    m._rect = { x, y, w: cardW, h: cardH };
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16.5px system-ui, sans-serif';
  ctx.fillText('Click a sortie (or press 1–6) · W/S throttle · mouse or arrows to fly · C camera · M sound', w / 2, y0 + cardH * 2 + gap + 42);
  ctx.fillStyle = 'rgba(255,233,196,0.85)';
  ctx.font = '500 14.5px system-ui, sans-serif';
  ctx.fillText('Thread rings, drop mail, rescue boats and grease the landing — fuel, stall and hull all count.', w / 2, y0 + cardH * 2 + gap + 68);
}

function drawFlightBackdrop(w, h) {
  const cam = new Camera(w, h);
  const keep = G.camera;
  G.camera = 'chase';
  placeCamera(cam);
  drawWorld(ctx, cam, {
    skyKey: G.mission.sky, time: G.time,
    objectives: G.objectives, nextIdx: 0, crates: [],
  });
  drawChasePlane(ctx, w, h, G.f, G.time, []);
  G.camera = keep;
}

function wrapText(text, x, y, maxW, lineH, maxLines) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineH);
}

function drawDebrief(w, h) {
  drawFlightBackdrop(w, h);
  ctx.fillStyle = 'rgba(6,12,22,0.58)';
  ctx.fillRect(0, 0, w, h);
  const r = G.result, f = G.f;
  const pw = 640, ph = 470, x = w / 2 - pw / 2, y = h / 2 - ph / 2;
  ctx.fillStyle = 'rgba(10,22,38,0.94)';
  ctx.beginPath(); ctx.roundRect(x, y, pw, ph, 20); ctx.fill();
  ctx.strokeStyle = '#ffc440'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = r.won ? '#30d158' : '#ff8a7a';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(r.won ? 'SORTIE COMPLETE' : 'SORTIE OVER', w / 2, y + 66);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(G.mission.name, w / 2, y + 98);
  // stars
  ctx.font = '52px system-ui, sans-serif';
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < r.stars ? '#ffc440' : 'rgba(255,255,255,0.22)';
    ctx.fillText('★', w / 2 + (i - 1) * 72, y + 162);
  }
  if (r.reason) {
    ctx.fillStyle = 'rgba(255,233,196,0.92)';
    ctx.font = '500 16px system-ui, sans-serif';
    wrapTextCentered(r.reason, w / 2, y + 196, pw - 90, 22);
  }
  const rows = [
    ['Objectives', `${G.objIndex} / ${G.objectives.length}`],
    ['Best combo', `×${Math.max(1, G.bestCombo)}`],
    ['Flight time', `${fmt(f.time)} s · ${(f.distance / 1000).toFixed(1)} km flown`],
    ['Top speed / ceiling', `${fmt(f.topSpeed * 1.944)} kt · ${fmt(f.maxAlt * 3.281)} ft`],
    ['Fuel / hull left', `${fmt(f.fuel)}% / ${fmt(f.hull)}%`],
  ];
  if (r.landing) rows.push(['Landing grade', `${r.landing.score}/100 — ${r.landing.label}`]);
  if (r.timeBonus) rows.push(['Time bonus', `+${fmt(r.timeBonus)}`]);
  ctx.font = '600 17px system-ui, sans-serif';
  rows.forEach(([k, v], i) => {
    const yy = y + 252 + i * 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,233,196,0.75)';
    ctx.fillText(k, x + 56, yy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(v, x + pw - 56, yy);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc440';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(`SCORE  ${fmt(r.score)}`, w / 2, y + ph - 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Enter — fly it again · ☰ MISSIONS — pick another sortie', w / 2, y + ph - 24);
}

function wrapTextCentered(text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy);
      yy += lineH;
      line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

// ---- deterministic screenshot scenes (real renders of the game's own code)
function setupShot(name) {
  G.shotMode = true;
  if (name === 'menu') {
    G.state = 'menu';
    G.mission = MISSIONS[0];
    G.objectives = G.mission.objectives.map((o) => ({ ...o, done: false }));
    G.f = newFlight(G.mission);
    Object.assign(G.f, { x: -1500, z: 1500, y: 430, heading: 0.95, bank: 0.24, pitch: 0.05, speed: 64 });
    G.time = 12;
    return;
  }
  const scenes = {
    cover: { mission: 0, pose: { x: -1603, z: 1005, y: 382, heading: 0.97, bank: 0.30, pitch: 0.05, speed: 71, throttle: 0.78 }, camera: 'chase', obj: 1, score: 2450, combo: 2 },
    cockpit: { mission: 3, pose: { x: -1650, z: 700, y: 232, heading: 0.55, bank: -0.05, pitch: -0.04, speed: 44, throttle: 0.42, gear: true, flaps: true }, camera: 'cockpit', obj: 3, score: 3120, combo: 3 },
    canyon: { mission: 2, pose: { x: -2657, z: -1813, y: 405, heading: 2.16, bank: -0.48, pitch: 0.0, speed: 82, throttle: 0.86 }, camera: 'chase', obj: 2, score: 1980, combo: 2 },
  };
  const sc = scenes[name] || scenes.cover;
  startMission(sc.mission);
  Object.assign(G.f, sc.pose);
  G.f.time = 96;
  G.f.fuel = Math.min(G.f.fuel, 78);
  G.objIndex = sc.obj;
  G.objectives.forEach((o, i) => { o.done = i < sc.obj; });
  G.score = sc.score;
  G.combo = sc.combo;
  G.camera = sc.camera;
  G.time = 30;
  G.message = name === 'cover' ? 'Ring threaded  +875'
    : name === 'cockpit' ? 'Approach ring 4/5 — runway ahead'
    : 'Gate threaded  +940';
  G.messageUntil = G.time + 99;
  // a few contrail puffs for the chase shots
  G.particles = Array.from({ length: 16 }, (_, i) => ({
    x: Math.sin(i * 2.4) * 9, y: 62 + i * 15, r: 4 + i * 1.7, life: 1 - i / 20,
  }));
}

const input = new Input(canvas, {
  camera() {
    if (G.state !== 'flying') return;
    G.camera = G.camera === 'chase' ? 'cockpit' : G.camera === 'cockpit' ? 'tower' : 'chase';
    say(`Camera: ${G.camera}`, 1.4);
    sound.ensure(); sound.click();
  },
  gear() {
    if (G.state !== 'flying') return;
    G.f.gear = !G.f.gear;
    sound.ensure(); sound.gear();
    say(G.f.gear ? 'Gear down — three greens' : 'Gear up', 1.6);
  },
  flaps() {
    if (G.state !== 'flying') return;
    G.f.flaps = !G.f.flaps;
    sound.ensure(); sound.click();
    say(G.f.flaps ? 'Flaps set' : 'Flaps up', 1.6);
  },
  drop: dropCrate,
  pause() {
    if (G.state === 'flying') { G.state = 'paused'; sound.quiet(); }
    else if (G.state === 'paused') G.state = 'flying';
  },
  sound: toggleSound,
  confirm() {
    sound.ensure();
    if (G.state === 'menu') startMission(G.missionIdx);
    else if (G.state === 'debrief') startMission(G.missionIdx);
  },
  restart() {
    if (G.state === 'flying' || G.state === 'debrief' || G.state === 'paused') startMission(G.missionIdx);
  },
  mission(i) {
    if (G.state === 'menu' || G.state === 'debrief') startMission(i);
  },
  wheel(dir) {
    if (G.state === 'flying') G.f.throttle = clamp(G.f.throttle + dir * 0.07, 0, 1);
  },
  click(e) {
    sound.ensure();
    if (G.state !== 'menu') return;
    const r = canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left) / r.width * canvas.width;
    const my = (e.clientY - r.top) / r.height * canvas.height;
    MISSIONS.forEach((m, i) => {
      const rc = m._rect;
      if (rc && mx >= rc.x && mx <= rc.x + rc.w && my >= rc.y && my <= rc.y + rc.h) startMission(i);
    });
  },
});

canvas.addEventListener('mousemove', (e) => {
  if (G.state !== 'menu') return;
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) / r.width * canvas.width;
  const my = (e.clientY - r.top) / r.height * canvas.height;
  G.menuHover = MISSIONS.findIndex((m) => m._rect &&
    mx >= m._rect.x && mx <= m._rect.x + m._rect.w && my >= m._rect.y && my <= m._rect.y + m._rect.h);
});

const soundBtn = document.getElementById('soundBtn');
const pauseBtn = document.getElementById('pauseBtn');
const menuBtn = document.getElementById('menuBtn');
function toggleSound() {
  sound.ensure();
  sound.setEnabled(!sound.enabled);
  soundBtn.textContent = sound.enabled ? '♪ SOUND ON' : '♪ SOUND OFF';
  if (sound.enabled) sound.click();
}
soundBtn.addEventListener('click', toggleSound);
pauseBtn.addEventListener('click', () => {
  sound.ensure();
  if (G.state === 'flying') { G.state = 'paused'; sound.quiet(); }
  else if (G.state === 'paused') G.state = 'flying';
});
menuBtn.addEventListener('click', () => {
  sound.ensure(); sound.click(); sound.quiet();
  G.state = 'menu';
  G.f = null;
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

if (shot) setupShot(shot);

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!G.shotMode) update(dt);
  else G.time += dt * 0.25;
  const w = canvas.width, h = canvas.height;
  if (G.state === 'menu') drawMenu(w, h);
  else if (G.state === 'debrief') drawDebrief(w, h);
  else drawFlight(w, h);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// exposed for the local self-test (physics + mission wiring), harmless in play
window.__emberwing = { G, MISSIONS, startMission, KEYS_HELP };
