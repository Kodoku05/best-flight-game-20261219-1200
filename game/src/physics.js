// Arcade-but-honest flight model: throttle, lift, stall, coordinated turns,
// wind, fuel, damage and graded landings. Pure state in, state out.
import { PLANE, WORLD, clamp, wrapAngle } from './config.js';
import { terrainHeight } from './terrain.js';

export function newFlight(mission) {
  const s = mission.start;
  return {
    x: s.x, z: s.z, y: s.alt,
    heading: s.heading, pitch: 0, bank: 0,
    speed: s.speed, vy: 0,
    throttle: 0.62, fuel: mission.fuel, hull: 100,
    gear: false, flaps: false, brake: false, boost: false,
    stalled: false, onGround: false, crashed: false, landed: false,
    time: 0, distance: 0, maxAlt: s.alt, topSpeed: s.speed,
    touch: null,
  };
}

// controls: {pitch:-1..1, bank:-1..1, rudder:-1..1, throttleDelta, brake, boost}
export function stepFlight(f, c, env, dt) {
  if (f.crashed || f.landed) return;
  f.time += dt;
  f.throttle = clamp(f.throttle + c.throttleDelta * PLANE.maxThrottleRate * dt, 0, 1);
  f.brake = c.brake; f.boost = c.boost && f.fuel > 0;

  const authority = clamp(f.speed / 55, 0.35, 1.15);
  f.bank += ((c.bank * 1.05) - f.bank) * Math.min(1, dt * 3.2);
  f.pitch = clamp(f.pitch + c.pitch * PLANE.pitchRate * authority * dt, -0.72, 0.62);
  if (c.pitch === 0) f.pitch += (0 - f.pitch) * Math.min(1, dt * 0.55);

  // coordinated turn from bank, plus a little rudder
  const turn = Math.sin(f.bank) * PLANE.turnRate * authority + c.rudder * 0.16 * authority;
  f.heading = wrapAngle(f.heading + turn * dt);

  // thrust, drag, gravity along the flight path
  const thrust = f.fuel > 0 ? f.throttle * (f.boost ? 26 : 15.5) : 0;
  const dragK = 0.0021 + (f.gear ? 0.0011 : 0) + (f.flaps ? 0.0016 : 0) + (f.brake ? 0.0042 : 0);
  const accel = thrust - dragK * f.speed * f.speed - Math.sin(f.pitch) * 9.8;
  f.speed = clamp(f.speed + accel * dt, 0, PLANE.maxSpeed + (f.boost ? 14 : 0));

  // lift: below stall speed (lower with flaps) the nose drops and she sinks
  const stallAt = PLANE.stallSpeed - (f.flaps ? 6 : 0);
  f.stalled = f.speed < stallAt && !f.onGround;
  if (f.stalled) f.pitch = clamp(f.pitch - dt * 0.5, -0.72, 0.62);

  const liftSink = f.stalled ? -9 - (stallAt - f.speed) * 0.55 : 0;
  f.vy = Math.sin(f.pitch) * f.speed + liftSink;
  if (f.y > WORLD.ceiling) f.vy = Math.min(f.vy, 0);

  // wind pushes the airframe; gusts in a storm
  const gust = env.rain ? Math.sin(f.time * 1.7) * env.wind * 0.45 : Math.sin(f.time * 0.4) * env.wind * 0.2;
  const windX = Math.sin(env.windDir) * (env.wind + gust);
  const windZ = Math.cos(env.windDir) * (env.wind + gust);

  f.x += (Math.sin(f.heading) * Math.cos(f.pitch) * f.speed + windX) * dt;
  f.z += (Math.cos(f.heading) * Math.cos(f.pitch) * f.speed + windZ) * dt;
  f.y += f.vy * dt;
  f.distance += f.speed * dt;
  f.maxAlt = Math.max(f.maxAlt, f.y);
  f.topSpeed = Math.max(f.topSpeed, f.speed);
  if (f.fuel > 0) f.fuel = Math.max(0, f.fuel - PLANE.fuelBurn * (0.25 + f.throttle) * (f.boost ? 3.2 : 1) * dt);

  // ground contact
  const ground = Math.max(terrainHeight(f.x, f.z), 0);
  const agl = f.y - ground;
  if (agl <= 2.2) {
    const rw = runwayLocal(f.x, f.z);
    const onRunway = Math.abs(rw.along) < WORLD.runway.length / 2 && Math.abs(rw.across) < WORLD.runway.width / 2;
    const sink = -f.vy;
    f.touch = { sink, speed: f.speed, bank: Math.abs(f.bank), onRunway, across: rw.across,
      align: Math.abs(wrapAngle(f.heading - WORLD.runway.heading)) };
    if (sink < 8 && Math.abs(f.bank) < 0.35 && (onRunway ? f.gear : sink < 4)) {
      // ground roll: on the strip with gear down, or a gentle field arrival.
      // Rolling off the end or across the meadow is bumpy, not fatal.
      f.y = ground + 2.2; f.onGround = true;
      const rough = onRunway ? 5 : 11;
      f.speed = Math.max(0, f.speed - dt * (f.brake ? 16 : rough));
      if (!onRunway && f.speed > 26) f.hull = Math.max(0, f.hull - dt * 3);
      f.vy = 0; f.pitch *= 0.8; f.bank *= 0.8;
      if (onRunway && !f.wasAirborneTouch) f.touchdownOnRunway = true;
      if (f.speed < 6 && (onRunway || f.touchdownOnRunway)) f.landed = true;
      if (f.speed > 34 && f.pitch > 0.05 && f.throttle > 0.7) {
        f.y = ground + 5; f.onGround = false;   // rotate and lift off again
      }
    } else if (agl <= 0.4 || sink > 11 || Math.abs(f.bank) > 0.65) {
      f.crashed = true;
      f.hull = Math.max(0, f.hull - 40 - sink * 6);
      f.y = ground + 1;
    } else {
      // rough-field bounce: damage, keep flying if she still has speed
      f.hull = Math.max(0, f.hull - 12 - sink * 2.5);
      f.y = ground + 3; f.vy = Math.abs(f.vy) * 0.25; f.pitch = Math.max(f.pitch, 0.06);
      if (f.hull <= 0) f.crashed = true;
    }
  } else {
    f.onGround = false;
  }
  return agl;
}

export function runwayLocal(x, z) {
  const rw = WORLD.runway;
  const dx = x - rw.x, dz = z - rw.z;
  const s = Math.sin(rw.heading), c = Math.cos(rw.heading);
  return { along: dx * s + dz * c, across: dx * c - dz * s };
}

// 0..100 landing grade from the recorded touchdown.
export function landingGrade(touch) {
  if (!touch || !touch.onRunway) return { score: 0, label: 'Off-strip arrival' };
  let score = 100;
  score -= Math.max(0, touch.sink - 1.2) * 11;
  score -= Math.abs(touch.across) * 1.1;
  score -= Math.max(0, touch.speed - 42) * 0.9;
  score -= touch.align * 26;
  score -= touch.bank * 40;
  score = Math.round(clamp(score, 0, 100));
  const label = score >= 90 ? 'Greased it — butter!' : score >= 75 ? 'Smooth arrival'
    : score >= 55 ? 'Firm but fair' : score >= 35 ? 'Heavy thump' : 'Any landing you walk away from…';
  return { score, label };
}
