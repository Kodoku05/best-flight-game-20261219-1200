// EMBERWING — Coast Courier. Shared constants for the flight model and world.
export const WORLD = {
  islandRadius: 5200,          // metres from centre to open sea
  ceiling: 2600,               // soft altitude ceiling (m)
  seaLevel: 0,
  runway: { x: -1450, z: 1150, heading: 0.5, length: 980, width: 46, elev: 38 },
  town: { x: 650, z: 1500, radius: 620 },
  harbour: { x: 1450, z: 2050 },
  lighthouse: { x: 2380, z: 2650 },
  canyon: { x: -2300, z: -1900 },
};

export const PLANE = {
  stallSpeed: 24,              // m/s, below this the wing lets go
  cruiseSpeed: 68,
  maxSpeed: 118,
  maxThrottleRate: 0.55,       // throttle travel per second
  turnRate: 0.62,              // rad/s at full bank
  pitchRate: 0.55,
  fuelCapacity: 100,
  fuelBurn: 0.16,              // units/s at full throttle
};

export const KEYS_HELP = [
  ['W / S', 'throttle up / down'],
  ['↑ ↓ or mouse', 'pitch (climb / dive)'],
  ['A / D or ← →', 'bank left / right'],
  ['Q / E', 'rudder'],
  ['Shift', 'boost (burns fuel fast)'],
  ['B', 'air brake'],
  ['F', 'flaps'],
  ['G', 'landing gear'],
  ['Space', 'drop mail crate'],
  ['C', 'camera: chase / cockpit / tower'],
  ['P', 'pause'],
  ['M', 'sound on / off'],
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
export const headingDeg = (rad) => ((rad * 180 / Math.PI) % 360 + 360) % 360;
export const fmt = (n, d = 0) => n.toLocaleString('en-US', {
  minimumFractionDigits: d, maximumFractionDigits: d,
});
