// Deterministic island terrain: heightfield, biomes and placed landmarks.
// One island, five recognisable districts: Ember Town and its harbour in the
// north-east, the airstrip on the west meadow, mesa canyon in the south-west,
// pine highlands in the south-east and a lighthouse point.
import { WORLD, clamp, lerp } from './config.js';

function hash(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  return lerp(
    lerp(hash(ix, iz), hash(ix + 1, iz), sx),
    lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), sx), sz);
}

function ridge(x, z) {
  return 1 - Math.abs(smoothNoise(x, z) * 2 - 1);
}

const gauss = (x, z, cx, cz, r) => {
  const dx = x - cx, dz = z - cz;
  return Math.exp(-(dx * dx + dz * dz) / (r * r));
};

// Height in metres. Sea is y=0; the island rises to ~640 m pine peaks.
export function terrainHeight(x, z) {
  const d = Math.hypot(x, z) / WORLD.islandRadius;
  const coast = clamp(1.18 - d * d * 1.35, 0, 1);
  let h = -26 + coast * coast * 150;
  // rolling farmland and meadow
  h += smoothNoise(x / 900, z / 900) * 90 * coast;
  h += smoothNoise(x / 260, z / 260) * 26 * coast;
  // south-east pine highlands
  h += gauss(x, z, 1900, -1700, 1750) * (300 + ridge(x / 700, z / 700) * 340);
  // north ridge behind the town
  h += gauss(x, z, -300, 2900, 1900) * 260;
  // south-west mesa canyon: plateau with a carved winding channel
  const mesa = gauss(x, z, WORLD.canyon.x, WORLD.canyon.z, 2100);
  const channel = Math.abs(Math.sin((x + 2300) / 620) * 420 + (z + 1900));
  h += mesa * 330 * clamp(channel / 520, 0, 1);
  // flatten the airstrip meadow and the town shelf so they read as built land
  const rw = WORLD.runway;
  const flatR = gauss(x, z, rw.x, rw.z, 950);
  h = lerp(h, rw.elev, clamp(flatR * 1.25, 0, 0.96));
  // approach corridor: keep the final-approach path clear of hills both ends
  const dxr = x - rw.x, dzr = z - rw.z;
  const along = dxr * Math.sin(rw.heading) + dzr * Math.cos(rw.heading);
  const across = dxr * Math.cos(rw.heading) - dzr * Math.sin(rw.heading);
  if (Math.abs(along) < 2400 && Math.abs(across) < 420) {
    const corridor = (1 - Math.abs(across) / 420) * (1 - Math.abs(along) / 2400);
    const ceiling = rw.elev + Math.max(0, Math.abs(along) - 500) * 0.055;
    if (h > ceiling) h = lerp(h, ceiling, clamp(corridor * 1.6, 0, 0.97));
  }
  const flatT = gauss(x, z, WORLD.town.x, WORLD.town.z, 1050);
  h = lerp(h, 52, clamp(flatT * 1.15, 0, 0.9));
  const flatH = gauss(x, z, WORLD.harbour.x, WORLD.harbour.z, 700);
  h = lerp(h, 6, clamp(flatH * 1.2, 0, 0.92));
  return h;
}

// Colour for a terrain cell, by height, slope and district.
export function terrainColour(x, z, h, slope, palette) {
  const n = smoothNoise(x / 180, z / 180);
  if (h < 2.5) return palette.sand;
  if (h < 14) return n > 0.5 ? palette.shore : palette.sand;
  // patchwork fields around the airstrip and town
  const fieldZone = gauss(x, z, -900, 500, 2400) + gauss(x, z, 500, 900, 2000);
  if (fieldZone > 0.55 && h < 130 && slope < 0.35) {
    const cell = hash(Math.floor(x / 340), Math.floor(z / 340));
    return cell < 0.34 ? palette.fieldA : cell < 0.67 ? palette.fieldB : palette.fieldC;
  }
  const mesaZone = gauss(x, z, WORLD.canyon.x, WORLD.canyon.z, 2100);
  if (mesaZone > 0.35 && h > 170) return n > 0.5 ? palette.mesa : palette.rock;
  if (slope > 0.85) return palette.rock;
  if (h > 470) return palette.snow;
  if (h > 300) return n > 0.45 ? palette.pine : palette.rock;
  if (h > 150) return n > 0.4 ? palette.forest : palette.grass;
  return n > 0.5 ? palette.grass : palette.meadow;
}

// Deterministic scatter: trees, houses, turbines, boats, clouds, birds.
function scatter(count, seed, test) {
  const out = [];
  let s = seed;
  const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return ((s >>> 8) & 0xffffff) / 0xffffff; };
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const x = (rnd() * 2 - 1) * 5000, z = (rnd() * 2 - 1) * 5000;
    const item = test(x, z, rnd);
    if (item) out.push(item);
  }
  return out;
}

export const TREES = scatter(520, 1234567, (x, z, rnd) => {
  const h = terrainHeight(x, z);
  if (h < 16 || h > 520) return null;
  if (Math.hypot(x - WORLD.runway.x, z - WORLD.runway.z) < 720) return null;
  if (Math.hypot(x - WORLD.town.x, z - WORLD.town.z) < 560) return null;
  return { x, z, y: h, s: 0.8 + rnd() * 0.9, hue: rnd() };
});

export const HOUSES = scatter(150, 987654, (x, z, rnd) => {
  const dx = x - WORLD.town.x, dz = z - WORLD.town.z;
  if (Math.hypot(dx, dz) > WORLD.town.radius) return null;
  const h = terrainHeight(x, z);
  if (h < 8) return null;
  return { x, z, y: h, w: 26 + rnd() * 30, d: 26 + rnd() * 30,
    hgt: 16 + rnd() * 46, rot: Math.floor(rnd() * 4) * Math.PI / 2, tone: rnd() };
});

export const TURBINES = [
  { x: -2900, z: 400 }, { x: -3150, z: -150 }, { x: -2650, z: -650 },
  { x: 300, z: 3300 }, { x: 900, z: 3450 },
].map((p, i) => ({ ...p, y: terrainHeight(p.x, p.z), phase: i * 1.7 }));

export const BOATS = scatter(26, 555111, (x, z, rnd) => {
  if (terrainHeight(x, z) > -4) return null;
  if (Math.hypot(x, z) > 6400) return null;
  return { x, z, rot: rnd() * Math.PI * 2, tone: rnd() };
});

export const CLOUDS = scatter(90, 24680, (x, z, rnd) => ({
  x: x * 1.5, z: z * 1.5, y: 780 + rnd() * 620, s: 180 + rnd() * 380, drift: 2 + rnd() * 4,
}));

export const LANDMARKS = [
  { name: 'Ember Town', x: WORLD.town.x, z: WORLD.town.z },
  { name: 'Harbour', x: WORLD.harbour.x, z: WORLD.harbour.z },
  { name: 'Lighthouse Point', x: WORLD.lighthouse.x, z: WORLD.lighthouse.z },
  { name: 'Mesa Canyon', x: WORLD.canyon.x, z: WORLD.canyon.z },
  { name: 'Pine Highlands', x: 1900, z: -1700 },
  { name: 'Wind Farm', x: -2900, z: -100 },
];
