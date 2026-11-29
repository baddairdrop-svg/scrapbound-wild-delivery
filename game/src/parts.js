// Part catalog and factory. Every part is a small particle cluster with a
// cost in scrap bolts, a mass, and a job in the vehicle. Nothing here is
// decorative: wheels roll, motors push, rockets thrust, balloons lift,
// wings glide, floats bob and TNT goes off on a hard landing.
import { Particle, LINK_WELD, LINK_SPRING } from './physics.js';

export const PARTS = [
  { id: 'woodblock', name: 'Wood Block', key: '1', cost: 30, w: 44, h: 44, mass: 1.1, friction: 0.55, buoyancy: 0.85, blurb: 'Light frame block' },
  { id: 'steelblock', name: 'Steel Block', key: '2', cost: 70, w: 44, h: 44, mass: 3.2, friction: 0.5, buoyancy: 0.25, blurb: 'Heavy, tough block' },
  { id: 'plank', name: 'Wood Plank', key: '3', cost: 40, w: 110, h: 18, mass: 1.0, friction: 0.55, buoyancy: 0.9, blurb: 'Long light deck' },
  { id: 'beam', name: 'Steel Beam', key: '4', cost: 90, w: 120, h: 20, mass: 2.8, friction: 0.45, buoyancy: 0.3, blurb: 'Strong long beam' },
  { id: 'wheel', name: 'Wheel', key: '5', cost: 35, r: 22, mass: 0.7, friction: 0.08, buoyancy: 0.7, blurb: 'Free rolling wheel' },
  { id: 'bigwheel', name: 'Big Wheel', key: '6', cost: 55, r: 34, mass: 1.0, friction: 0.08, buoyancy: 0.7, blurb: 'Climbs rough ground' },
  { id: 'motorwheel', name: 'Motor Wheel', key: '7', cost: 110, r: 24, mass: 1.3, friction: 0.06, buoyancy: 0.6, blurb: 'Drives with A/D' },
  { id: 'balloon', name: 'Balloon', key: '8', cost: 80, r: 26, mass: 0.25, friction: 0.2, buoyancy: 1.4, blurb: 'Lifts the rig' },
  { id: 'rocket', name: 'Rocket', key: '9', cost: 130, w: 22, h: 52, mass: 1.2, friction: 0.4, buoyancy: 0.5, blurb: 'Thrust with W' },
  { id: 'propeller', name: 'Propeller', key: '0', cost: 100, r: 20, mass: 0.8, friction: 0.3, buoyancy: 0.7, blurb: 'Pushes with W' },
  { id: 'wing', name: 'Wing', key: 'Q', cost: 85, w: 96, h: 14, mass: 0.6, friction: 0.3, buoyancy: 0.9, blurb: 'Glides at speed' },
  { id: 'crate', name: 'Cargo Crate', key: 'E', cost: 0, w: 40, h: 40, mass: 1.4, friction: 0.6, buoyancy: 0.8, blurb: 'Deliver this crate' },
  { id: 'tnt', name: 'TNT Barrel', key: 'T', cost: 60, r: 20, mass: 1.1, friction: 0.5, buoyancy: 0.7, blurb: 'Boom on hard hits' },
  { id: 'weight', name: 'Weight', key: 'G', cost: 25, w: 30, h: 30, mass: 4.5, friction: 0.6, buoyancy: 0.15, blurb: 'Ballast, low and heavy' },
  { id: 'float', name: 'Float', key: 'F', cost: 45, w: 84, h: 20, mass: 0.5, friction: 0.35, buoyancy: 2.2, blurb: 'Boat hull piece' },
  { id: 'engine', name: 'Engine', key: 'N', cost: 120, w: 44, h: 32, mass: 2.2, friction: 0.5, buoyancy: 0.3, blurb: 'Powers linked wheels' },
  { id: 'fan', name: 'Fan', key: 'V', cost: 90, r: 20, mass: 0.9, friction: 0.3, buoyancy: 0.7, blurb: 'Air thrust with W' },
  { id: 'seat', name: 'Driver Seat', key: 'C', cost: 40, w: 32, h: 30, mass: 0.6, friction: 0.6, buoyancy: 0.8, blurb: 'Pip rides here' },
  { id: 'brake', name: 'Brake', key: 'X', cost: 50, r: 15, mass: 0.5, friction: 0.9, buoyancy: 0.5, blurb: 'Strong stop with S' },
  { id: 'suspension', name: 'Suspension', key: 'U', cost: 70, w: 18, h: 40, mass: 0.8, friction: 0.4, buoyancy: 0.6, blurb: 'Absorbs bumps' },
  { id: 'steering', name: 'Steering', key: 'J', cost: 60, w: 36, h: 22, mass: 0.5, friction: 0.4, buoyancy: 0.7, blurb: 'A/D tilts in air' },
  { id: 'piston', name: 'Piston', key: 'I', cost: 80, w: 20, h: 46, mass: 1.0, friction: 0.4, buoyancy: 0.5, blurb: 'Extends with W' },
];

export const LINK_TOOLS = [
  { id: 'weld', name: 'Weld', blurb: 'Rigid joint (2 links)' },
  { id: 'hinge', name: 'Hinge', blurb: 'Free swinging joint' },
  { id: 'rope', name: 'Rope', blurb: 'Hangs, never pushes' },
  { id: 'spring', name: 'Spring', blurb: 'Bouncy suspension' },
];

export function partDef(id) {
  return PARTS.find((p) => p.id === id) || PARTS[0];
}

let nextBodyId = 1;

function boxBody(world, def, x, y, angle) {
  const hw = def.w / 2;
  const hh = def.h / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([lx, ly]) => world.addParticle(new Particle(x + lx * cos - ly * sin, y + lx * sin + ly * cos, def.mass / 4, 7, def.friction)));
  const body = makeBody(def, corners, x, y, angle);
  const link = (a, b) => {
    const c = world.linkBetween(a, b, LINK_WELD, 1.2);
    c.internal = true;
    body.constraints.push(c);
  };
  link(corners[0], corners[1]);
  link(corners[1], corners[2]);
  link(corners[2], corners[3]);
  link(corners[3], corners[0]);
  link(corners[0], corners[2]);
  link(corners[1], corners[3]);
  return body;
}

function discBody(world, def, x, y, angle) {
  const center = world.addParticle(new Particle(x, y, def.mass, def.r, def.friction));
  const body = makeBody(def, [center], x, y, angle);
  body.spin = 0;
  body.spinVel = 0;
  return body;
}

function makeBody(def, particles, x, y, angle) {
  const body = {
    id: nextBodyId,
    kind: def.id,
    def,
    particles,
    constraints: [],
    angle,
    buoyancy: def.buoyancy,
    fuel: def.id === 'rocket' ? 100 : 0,
    exploded: false,
    popped: false,
    spin: 0,
    spinVel: 0,
    bornAt: 0,
  };
  nextBodyId += 1;
  for (const p of particles) p.body = body;
  return body;
}

// Suspension: rigid top/bottom plates joined by soft spring edges, so a
// wheel hung under it can travel and soak up bumps instead of bouncing
// the whole rig. Real spring constraints, not a visual trick.
function suspensionBody(world, def, x, y, angle) {
  const hw = def.w / 2;
  const hh = def.h / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([lx, ly]) => world.addParticle(new Particle(x + lx * cos - ly * sin, y + lx * sin + ly * cos, def.mass / 4, 6, def.friction)));
  const body = makeBody(def, corners, x, y, angle);
  const link = (a, b, type, strain) => {
    const c = world.linkBetween(a, b, type, strain);
    c.internal = true;
    body.constraints.push(c);
  };
  link(corners[0], corners[1], LINK_WELD, 1.2); // top plate
  link(corners[3], corners[2], LINK_WELD, 1.2); // bottom plate
  link(corners[0], corners[3], LINK_SPRING, 2.5); // left spring
  link(corners[1], corners[2], LINK_SPRING, 2.5); // right spring
  link(corners[0], corners[2], LINK_SPRING, 2.5); // diagonal springs
  link(corners[1], corners[3], LINK_SPRING, 2.5);
  return body;
}

// Piston: two end particles on one internal constraint whose rest length
// the game extends while W is held — a real linear actuator that pushes
// whatever it is bolted between.
function pistonBody(world, def, x, y, angle) {
  const hh = def.h / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const top = world.addParticle(new Particle(x - -hh * sin, y + -hh * cos, def.mass / 2, 8, def.friction));
  const bottom = world.addParticle(new Particle(x - hh * sin, y + hh * cos, def.mass / 2, 8, def.friction));
  const body = makeBody(def, [top, bottom], x, y, angle);
  const c = world.linkBetween(top, bottom, LINK_WELD, 3.0);
  c.internal = true;
  body.constraints.push(c);
  body.pistonConstraint = c;
  body.pistonRest0 = c.rest;
  return body;
}

export function createPart(world, kind, x, y, angle) {
  const def = partDef(kind);
  if (def.id === 'suspension') return suspensionBody(world, def, x, y, angle);
  if (def.id === 'piston') return pistonBody(world, def, x, y, angle);
  if (def.r) return discBody(world, def, x, y, angle);
  return boxBody(world, def, x, y, angle);
}

export function bodyCenter(body) {
  let x = 0;
  let y = 0;
  for (const p of body.particles) {
    x += p.x;
    y += p.y;
  }
  return { x: x / body.particles.length, y: y / body.particles.length };
}

export function bodyAngle(body) {
  if (body.particles.length < 2) return body.angle;
  const a = body.particles[0];
  const b = body.particles[1];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export function bodySpeed(body, dt) {
  const c = bodyCenter(body);
  let px = 0;
  let py = 0;
  for (const p of body.particles) {
    px += p.px;
    py += p.py;
  }
  px /= body.particles.length;
  py /= body.particles.length;
  return Math.hypot(c.x - px, c.y - py) / dt;
}
