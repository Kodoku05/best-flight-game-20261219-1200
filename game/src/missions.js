// Six sorties over Ember Island. Each mission sets its own light, weather,
// start pose and objective chain; the renderer and physics read the same data.
import { WORLD } from './config.js';
import { terrainHeight } from './terrain.js';

const ring = (x, z, alt, r = 46) => ({ kind: 'ring', x, z, y: Math.max(alt, terrainHeight(x, z) + 90), r });
const pad = (x, z, name) => ({ kind: 'pad', x, z, y: terrainHeight(x, z), r: 90, name });
const beacon = (x, z, name) => ({ kind: 'beacon', x, z, y: terrainHeight(x, z) + 60, r: 130, name });
const land = () => ({ kind: 'land', x: WORLD.runway.x, z: WORLD.runway.z, y: WORLD.runway.elev, r: 0, name: 'Ember Strip' });
const visit = (x, z, name) => ({ kind: 'visit', x, z, y: terrainHeight(x, z) + 160, r: 420, name });

export const MISSIONS = [
  {
    id: 'dawn-rings', name: '1 · Dawn Ring Run', icon: '◎',
    brief: 'Thread 12 courier rings from the strip to the lighthouse before the sun clears the ridge.',
    detail: '12 rings · golden dawn · gentle wind',
    sky: 'dawn', wind: 2, rain: 0, fuel: 100, timeLimit: 420,
    start: { x: -2600, z: 300, alt: 420, heading: 0.9, speed: 62 },
    objectives: [
      ring(-1900, 800, 380), ring(-1250, 1250, 340), ring(-500, 1050, 430),
      ring(150, 1500, 390), ring(750, 1850, 350), ring(1350, 2150, 320),
      ring(1900, 2450, 300), ring(2380, 2900, 330), ring(1750, 3300, 460),
      ring(900, 3050, 520), ring(100, 2600, 480), ring(-700, 2050, 420),
    ],
  },
  {
    id: 'mail-drop', name: '2 · Mail Drop', icon: '✉',
    brief: 'Drop a mail crate (Space) onto each of the 5 marked pads. Low and slow scores best.',
    detail: '5 crate drops · midday · calm',
    sky: 'day', wind: 1, rain: 0, fuel: 100, timeLimit: 600,
    start: { x: -2400, z: 600, alt: 520, heading: 1.1, speed: 60 },
    objectives: [
      pad(650, 1500, 'Ember Town green'), pad(1450, 2050, 'Harbour pier'),
      pad(-2900, -100, 'Wind farm hut'), pad(1900, -1500, 'Highland lodge'),
      pad(-2300, -1900, 'Canyon camp'), land(),
    ],
  },
  {
    id: 'canyon', name: '3 · Canyon Slalom', icon: '≋',
    brief: 'Ten gates down the mesa channel. Stay low, bank hard, and beat the clock.',
    detail: '10 slalom gates · late afternoon · gusty',
    sky: 'dusk', wind: 5, rain: 0, fuel: 85, timeLimit: 300,
    start: { x: -3900, z: -2600, alt: 620, heading: 0.75, speed: 74 },
    objectives: [
      ring(-3250, -2150, 430, 40), ring(-2750, -1750, 380, 40),
      ring(-2300, -2050, 350, 38), ring(-1850, -1650, 370, 38),
      ring(-1400, -1950, 340, 36), ring(-950, -1500, 380, 36),
      ring(-500, -1800, 400, 36), ring(-50, -1350, 450, 40),
      ring(400, -1650, 500, 42), ring(850, -1200, 560, 44),
    ],
  },
  {
    id: 'night-landing', name: '4 · Night Landing', icon: '☾',
    brief: 'Follow the lit rings home and put her down on Ember Strip. Gear down (G), flaps (F).',
    detail: '4 approach rings + graded landing · night',
    sky: 'night', wind: 3, rain: 0, fuel: 70, timeLimit: 480,
    start: { x: 1800, z: 2600, alt: 780, heading: -2.25, speed: 64 },
    objectives: [
      ring(900, 2150, 620, 52), ring(0, 1750, 520, 52),
      ring(-800, 1400, 420, 50), ring(-1250, 1220, 300, 48), land(),
    ],
  },
  {
    id: 'storm-rescue', name: '5 · Storm Rescue', icon: '⚡',
    brief: 'Three boats are calling for help in the squall. Find each beacon, then land through the rain.',
    detail: '3 rescue beacons + landing · storm, strong wind',
    sky: 'storm', wind: 11, rain: 1, fuel: 90, timeLimit: 600,
    start: { x: -1200, z: 900, alt: 560, heading: 1.4, speed: 66 },
    objectives: [
      beacon(2600, 3200, 'Fishing boat Kestrel'),
      beacon(3400, 600, 'Ferry Gullwing'),
      beacon(600, -3300, 'Sailboat Petrel'), land(),
    ],
  },
  {
    id: 'free-flight', name: '6 · Free Flight', icon: '✈',
    brief: 'Sunset over the island. Buzz all 6 landmarks at your own pace — no clock, full tank.',
    detail: '6 landmarks · sunset · calm',
    sky: 'sunset', wind: 1, rain: 0, fuel: 100, timeLimit: 0,
    start: { x: -2200, z: 200, alt: 640, heading: 1.0, speed: 66 },
    objectives: [
      visit(650, 1500, 'Ember Town'), visit(1450, 2050, 'Harbour'),
      visit(2380, 2650, 'Lighthouse Point'), visit(1900, -1700, 'Pine Highlands'),
      visit(-2300, -1900, 'Mesa Canyon'), visit(-2900, -100, 'Wind Farm'),
    ],
  },
];

export const SKIES = {
  dawn:   { top: '#2c4a7c', mid: '#e8906a', low: '#ffd9a0', sun: '#fff3c4', sunAlt: 0.10, sunAz: 1.15,
            fog: 'rgba(244,183,140,', ground: 1.0, stars: 0, cloud: 'rgba(255,224,196,0.85)' },
  day:    { top: '#2f6fb8', mid: '#7db8e8', low: '#dff2ff', sun: '#ffffff', sunAlt: 0.85, sunAz: 0.6,
            fog: 'rgba(190,220,245,', ground: 1.08, stars: 0, cloud: 'rgba(255,255,255,0.92)' },
  dusk:   { top: '#3a3f74', mid: '#c65f4e', low: '#ffb36b', sun: '#ffe6b0', sunAlt: 0.14, sunAz: -1.9,
            fog: 'rgba(226,150,110,', ground: 0.92, stars: 0.15, cloud: 'rgba(255,205,170,0.8)' },
  sunset: { top: '#43356e', mid: '#d96a5a', low: '#ffc46b', sun: '#fff0b8', sunAlt: 0.07, sunAz: -2.2,
            fog: 'rgba(240,170,120,', ground: 0.95, stars: 0.1, cloud: 'rgba(255,214,180,0.85)' },
  night:  { top: '#050b1d', mid: '#10233f', low: '#274a6b', sun: '#e8f1ff', sunAlt: 0.55, sunAz: 2.4,
            fog: 'rgba(30,55,90,', ground: 0.52, stars: 1, cloud: 'rgba(70,95,130,0.55)' },
  storm:  { top: '#2b3542', mid: '#55626e', low: '#93a3ab', sun: '#cfd8dc', sunAlt: 0.5, sunAz: 0.9,
            fog: 'rgba(140,155,165,', ground: 0.72, stars: 0, cloud: 'rgba(90,102,112,0.95)' },
};

export const PALETTES = {
  day: {
    sand: '#e8d29a', shore: '#cdbb84', grass: '#5f9e4e', meadow: '#79b45c',
    fieldA: '#a8b84e', fieldB: '#d9b84f', fieldC: '#7fae56', forest: '#3d7a44',
    pine: '#2c5c3e', rock: '#8a7a68', mesa: '#b06a44', snow: '#f4f7fa', water: '#1d6f9e', waterHi: '#57b6d9',
  },
  night: {
    sand: '#4a4a55', shore: '#3d4450', grass: '#1e3a2e', meadow: '#254636',
    fieldA: '#2c4230', fieldB: '#3a3d2c', fieldC: '#27402f', forest: '#17301f',
    pine: '#122619', rock: '#33363e', mesa: '#4a3630', snow: '#8fa3b8', water: '#0a2c47', waterHi: '#1d4e73',
  },
};
