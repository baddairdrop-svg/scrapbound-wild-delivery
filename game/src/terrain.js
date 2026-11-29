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

export const LEVELS = [
  {
    id: 'hills1',
    name: '1 · First Delivery',
    world: 'hills',
    budget: 650,
    par: 420,
    hint: 'Bolt wheels under a plank, add a motor wheel, load the crate and drive to the flag.',
    start: { x: 320, y: 470 },
    flag: { x: 1750, y: 520 },
    waterY: null,
    terrain: pts([[0, 560], [700, 560], [1050, 520], [1400, 560], [2100, 560], [2600, 545], [3600, 560]]),
  },
  {
    id: 'hills2',
    name: '2 · River Hop',
    world: 'hills',
    budget: 800,
    par: 560,
    hint: 'Water ahead. Bridge it, jump it with a rocket, or float across on Floats.',
    start: { x: 320, y: 470 },
    flag: { x: 2350, y: 520 },
    waterY: 590,
    terrain: pts([[0, 560], [900, 560], [1150, 640], [1650, 640], [1900, 560], [3600, 560]]),
  },
  {
    id: 'canyon1',
    name: '3 · Canyon Jump',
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
    id: 'canyon2',
    name: '4 · Cliff Climb',
    world: 'canyon',
    budget: 1050,
    par: 760,
    hint: 'Steep steps to a high post. Balloons lift, propellers push — balance the crate low.',
    start: { x: 320, y: 500 },
    flag: { x: 2400, y: 300 },
    waterY: null,
    terrain: pts([[0, 560], [900, 560], [1200, 470], [1600, 470], [1900, 380], [3600, 340]]),
  },
  {
    id: 'islands1',
    name: '5 · Island Ferry',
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
    id: 'islands2',
    name: '6 · Sky Post',
    world: 'islands',
    budget: 1200,
    par: 880,
    hint: 'The post sits on a mesa across the bay. Hybrid rigs win: lift, thrust and a gentle landing.',
    start: { x: 320, y: 470 },
    flag: { x: 2750, y: 330 },
    waterY: 600,
    terrain: pts([[0, 545], [750, 545], [1000, 670], [2250, 670], [2500, 370], [3600, 370]]),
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
