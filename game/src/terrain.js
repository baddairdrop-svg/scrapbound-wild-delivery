// Level terrains: heightfield polylines with water, start pads and flags.
// World coordinates: x runs 0..3600, y grows downward, ground sits near 560.
// Each level teaches one new idea and keeps several working solutions open.
import { mulberry32, range } from './rng.js';

export const WORLDS = {
  hills: { skyTop: '#5fb6e8', skyBot: '#dff6ff', far: '#9fd49a', near: '#6fbf5e', ground: '#7bc950', dirt: '#8a5a33', accent: '#ffb703' },
  canyon: { skyTop: '#6ec1e4', skyBot: '#ffe8c9', far: '#e0a878', near: '#c97b4a', ground: '#d99a5b', dirt: '#9c5b2e', accent: '#ef476f' },
  islands: { skyTop: '#4fb3d9', skyBot: '#e0fbff', far: '#7fd1c0', near: '#4db6a0', ground: '#f2d492', dirt: '#c9a35c', accent: '#06d6a0' },
};

function pts(list) {
  return list.map(([x, y]) => ({ x, y }));
}

// Campaign: 3 worlds x 5 deliveries, then the Free Build yard.
// Optional level fields: wind (px/s^2 headwind), sandZones (high-drag
// ground), obstacles (pre-placed bodies like TNT barrels).
export const LEVELS = [
  // ---- WORLD 1 · GREEN HILLS ----
  {
    id: 'hills1',
    name: '1 · First Delivery',
    world: 'hills',
    budget: 650,
    par: 420,
    hint: 'Tutorial: bolt wheels under a plank, add a motor wheel, load the crate and drive to the flag.',
    start: { x: 320, y: 470 },
    flag: { x: 1750, y: 520 },
    waterY: null,
    terrain: pts([[0, 560], [700, 560], [1050, 520], [1400, 560], [2100, 560], [2600, 545], [3600, 560]]),
  },
  {
    id: 'rocky',
    name: '2 · Rocky Road',
    world: 'hills',
    budget: 700,
    par: 480,
    hint: 'Bumpy rocks ahead. Big wheels and a suspension strut smooth the ride — keep the crate strapped low.',
    start: { x: 320, y: 470 },
    flag: { x: 2150, y: 520 },
    waterY: null,
    terrain: pts([[0, 560], [500, 560], [650, 530], [800, 565], [950, 535], [1100, 560], [1250, 528], [1400, 562], [1600, 540], [2000, 560], [3600, 560]]),
  },
  {
    id: 'climb',
    name: '3 · Steep Climb',
    world: 'hills',
    budget: 800,
    par: 560,
    hint: 'A long steep climb to the post. An engine makes plain wheels drive — bring power, not just wheels.',
    start: { x: 320, y: 470 },
    flag: { x: 2300, y: 350 },
    waterY: null,
    terrain: pts([[0, 560], [600, 560], [1500, 390], [2100, 390], [2400, 430], [3600, 430]]),
  },
  {
    id: 'bridge',
    name: '4 · Broken Bridge',
    world: 'hills',
    budget: 850,
    par: 600,
    hint: 'The bridge is out over the river. Bridge it with beams, jump it with a rocket, or float across.',
    start: { x: 320, y: 470 },
    flag: { x: 2250, y: 520 },
    waterY: 615,
    terrain: pts([[0, 560], [900, 560], [1020, 650], [1480, 650], [1600, 560], [3600, 560]]),
  },
  {
    id: 'bigjump',
    name: '5 · Big Jump',
    world: 'hills',
    budget: 950,
    par: 680,
    hint: 'A ramp, a gorge, and a long way down. Build speed, add a rocket or wing, and stick the landing.',
    start: { x: 320, y: 470 },
    flag: { x: 2500, y: 505 },
    waterY: null,
    terrain: pts([[0, 560], [750, 560], [1050, 475], [1200, 475], [1400, 645], [1850, 645], [2150, 545], [3600, 545]]),
  },
  // ---- WORLD 2 · DESERT CANYON ----
  {
    id: 'canyonentry',
    name: '6 · Canyon Entry',
    world: 'canyon',
    budget: 900,
    par: 620,
    hint: 'Welcome to the desert. Rolling mesas, no water — a sturdy ground rig with a spare wheel does fine.',
    start: { x: 320, y: 470 },
    flag: { x: 2250, y: 505 },
    waterY: null,
    terrain: pts([[0, 545], [800, 545], [1100, 505], [1500, 545], [1900, 500], [2400, 545], [3600, 545]]),
  },
  {
    id: 'canyon1',
    name: '7 · Canyon Jump',
    world: 'canyon',
    budget: 950,
    par: 680,
    hint: 'A wide gap. Rockets and wings love speed — build light and aim for the far rim.',
    start: { x: 320, y: 470 },
    flag: { x: 2500, y: 500 },
    waterY: null,
    terrain: pts([[0, 540], [1000, 540], [1250, 700], [1750, 700], [2000, 520], [3600, 520]]),
  },
  {
    id: 'sand',
    name: '8 · Sand Trouble',
    world: 'canyon',
    budget: 1000,
    par: 720,
    hint: 'Deep sand patches sap your speed. Big wheels, an engine, and momentum carry you through.',
    start: { x: 320, y: 470 },
    flag: { x: 2800, y: 505 },
    waterY: null,
    sandZones: [{ x1: 900, x2: 1500 }, { x1: 1900, x2: 2600 }],
    terrain: pts([[0, 545], [3600, 545]]),
  },
  {
    id: 'explosive',
    name: '9 · Explosive Route',
    world: 'canyon',
    budget: 1050,
    par: 760,
    hint: 'Old TNT barrels litter the route. Roll gently past them — or use the blast. A brake helps you creep.',
    start: { x: 320, y: 470 },
    flag: { x: 2650, y: 505 },
    waterY: null,
    obstacles: [
      { kind: 'tnt', x: 1400, y: 495 },
      { kind: 'tnt', x: 1700, y: 495 },
      { kind: 'tnt', x: 2000, y: 517 },
    ],
    terrain: pts([[0, 545], [1200, 545], [1500, 500], [2100, 545], [3600, 545]]),
  },
  {
    id: 'high',
    name: '10 · High Delivery',
    world: 'canyon',
    budget: 1150,
    par: 820,
    hint: 'The post sits on a high mesa across the pit. Balloons lift, propellers push — balance the crate low.',
    start: { x: 320, y: 470 },
    flag: { x: 2400, y: 310 },
    waterY: null,
    terrain: pts([[0, 545], [700, 545], [900, 690], [1350, 690], [1750, 350], [3600, 350]]),
  },
  // ---- WORLD 3 · ISLANDS ----
  {
    id: 'islands1',
    name: '11 · Island Ferry',
    world: 'islands',
    budget: 1000,
    par: 720,
    hint: 'Open water. Floats plus a propeller make a boat; balloons make a ferry in the sky.',
    start: { x: 320, y: 470 },
    flag: { x: 2600, y: 500 },
    waterY: 585,
    terrain: pts([[0, 540], [800, 540], [1050, 660], [2150, 660], [2400, 540], [3600, 540]]),
  },
  {
    id: 'deep',
    name: '12 · Deep Water',
    world: 'islands',
    budget: 1100,
    par: 800,
    hint: 'A long deep crossing. Buoyancy is everything: floats, a fan or propeller, and keep the crate dry.',
    start: { x: 320, y: 470 },
    flag: { x: 3000, y: 500 },
    waterY: 590,
    terrain: pts([[0, 540], [600, 540], [850, 690], [2600, 690], [2850, 540], [3600, 540]]),
  },
  {
    id: 'wind',
    name: '13 · Wind Challenge',
    world: 'islands',
    budget: 1100,
    par: 800,
    hint: 'A stiff headwind blows off the sea. Heavy rigs and strong thrust punch through; balloons drift.',
    start: { x: 320, y: 470 },
    flag: { x: 2550, y: 505 },
    waterY: 575,
    wind: -170,
    terrain: pts([[0, 545], [900, 545], [1200, 600], [1800, 600], [2100, 545], [3600, 545]]),
  },
  {
    id: 'rescue',
    name: '14 · Island Rescue',
    world: 'islands',
    budget: 1200,
    par: 880,
    hint: 'Water, then a climb to the lookout. Hybrid rigs win: float across, then drive or fly up.',
    start: { x: 320, y: 470 },
    flag: { x: 2750, y: 505 },
    waterY: 600,
    terrain: pts([[0, 545], [700, 545], [950, 660], [1600, 660], [1850, 480], [2200, 480], [2450, 545], [3600, 545]]),
  },
  {
    id: 'ultimate',
    name: '15 · Ultimate Delivery',
    world: 'islands',
    budget: 1400,
    par: 1000,
    hint: 'Everything at once: climb, water, wind and a high final post. Bring your best machine.',
    start: { x: 320, y: 470 },
    flag: { x: 2950, y: 340 },
    waterY: 590,
    wind: -90,
    terrain: pts([[0, 550], [600, 550], [900, 430], [1300, 430], [1500, 640], [2100, 640], [2350, 380], [3600, 380]]),
  },
  {
    id: 'free',
    name: 'Free Build Yard',
    world: 'hills',
    budget: 99999,
    par: 0,
    hint: 'Unlimited scrap. Build anything, break everything, save your wildest blueprint.',
    start: { x: 420, y: 470 },
    flag: { x: 3000, y: 520 },
    waterY: 610,
    terrain: pts([[0, 560], [1500, 560], [1750, 640], [2050, 640], [2300, 560], [3600, 560]]),
  },
];

export class Terrain {
  constructor(level) {
    this.level = level;
    this.points = level.terrain;
    this.waterY = level.waterY;
    this.decor = buildDecor(level);
  }

  heightAt(x) {
    const p = this.points;
    if (x <= p[0].x) return p[0].y;
    for (let i = 1; i < p.length; i += 1) {
      if (x <= p[i].x) {
        const a = p[i - 1];
        const b = p[i];
        const t = (x - a.x) / Math.max(1, b.x - a.x);
        return a.y + (b.y - a.y) * t;
      }
    }
    return p[p.length - 1].y;
  }

  isWaterAt(x, y) {
    if (this.waterY === null) return false;
    return y > this.waterY && this.heightAt(x) > this.waterY;
  }

  sandAt(x) {
    const zones = this.level.sandZones;
    if (!zones) return false;
    return zones.some((z) => x >= z.x1 && x <= z.x2);
  }
}

function buildDecor(level) {
  const rng = mulberry32(level.id.length * 977 + level.flag.x);
  const items = [];
  for (let x = 80; x < 3550; x += 90) {
    if (rng() < 0.45) continue;
    items.push({ x: x + range(rng, -30, 30), kind: Math.floor(rng() * 4), s: range(rng, 0.7, 1.3) });
  }
  const clouds = [];
  for (let i = 0; i < 10; i += 1) clouds.push({ x: rng() * 3600, y: range(rng, 40, 170), s: range(rng, 0.8, 1.6), v: range(rng, 4, 10) });
  return { items, clouds };
}
