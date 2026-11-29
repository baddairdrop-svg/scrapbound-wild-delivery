// Verlet physics core: particles, distance constraints, terrain and water.
// Bodies are small particle clusters held together by constraints, so weight,
// torque and breakage all come from the same rules. No predetermined motion:
// every part moves only because forces and constraints move it.
import { GRAVITY, clamp } from './config.js';

export const LINK_WELD = 'weld';
export const LINK_HINGE = 'hinge';
export const LINK_ROPE = 'rope';
export const LINK_SPRING = 'spring';

export class Particle {
  constructor(x, y, mass, radius, friction) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.mass = mass;
    this.invMass = mass > 0 ? 1 / mass : 0;
    this.radius = radius;
    this.friction = friction;
    this.frozen = false;
    this.body = null;
    this.inWater = false;
    this.touching = false;
  }

  velocity(dt) {
    return { vx: (this.x - this.px) / dt, vy: (this.y - this.py) / dt };
  }
}

export class Constraint {
  constructor(a, b, rest, type, breakStrain) {
    this.a = a;
    this.b = b;
    this.rest = rest;
    this.type = type;
    this.breakStrain = breakStrain;
    this.strain = 0;
    this.alive = true;
    this.internal = false;
  }
}

export class PhysicsWorld {
  constructor(terrain) {
    this.terrain = terrain;
    this.particles = [];
    this.constraints = [];
    this.gravityScale = 1;
    this.wind = 0;
    this.events = [];
    this.iterations = 3;
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(a, b, rest, type, breakStrain) {
    const c = new Constraint(a, b, rest, type || LINK_WELD, breakStrain || 0.55);
    this.constraints.push(c);
    return c;
  }

  linkBetween(a, b, type, breakStrain) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const rest = Math.max(4, Math.hypot(dx, dy));
    return this.addConstraint(a, b, rest, type, breakStrain);
  }

  clearEvents() {
    this.events.length = 0;
  }

  step(dt, forces) {
    const g = GRAVITY * this.gravityScale;
    const drag = 0.999;
    const waterDrag = 0.94;
    for (const p of this.particles) {
      if (p.frozen || p.invMass === 0) continue;
      const vx = (p.x - p.px) * drag;
      const vy = (p.y - p.py) * drag;
      p.px = p.x;
      p.py = p.y;
      let ax = this.wind;
      let ay = g;
      if (forces) {
        const f = forces(p);
        if (f) {
          ax += f.fx * p.invMass;
          ay += f.fy * p.invMass;
        }
      }
      p.inWater = this.terrain.isWaterAt(p.x, p.y);
      if (p.inWater) {
        const depth = clamp((p.y - this.terrain.waterY) / 60, 0, 1);
        ay -= g * 1.25 * depth * (p.body ? p.body.buoyancy : 1);
        p.x += vx * waterDrag + ax * dt * dt;
        p.y += vy * waterDrag + ay * dt * dt;
      } else {
        p.x += vx + ax * dt * dt;
        p.y += vy + ay * dt * dt;
      }
      p.touching = false;
    }
    for (let k = 0; k < this.iterations; k += 1) {
      for (const c of this.constraints) this.solveConstraint(c);
      this.collideTerrain();
      if (k === this.iterations - 1) this.collideParticles();
    }
    this.checkBreakage();
  }

  solveConstraint(c) {
    if (!c.alive) return;
    const a = c.a;
    const b = c.b;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 0.0001;
    c.strain = (d - c.rest) / c.rest;
    if (c.type === LINK_ROPE && d <= c.rest) return;
    const wSum = a.invMass + b.invMass;
    if (wSum === 0) return;
    let stiff = 1;
    if (c.type === LINK_SPRING) stiff = 0.18;
    else if (c.type === LINK_ROPE) stiff = 0.9;
    else if (c.type === LINK_HINGE) stiff = 0.95;
    const diff = ((d - c.rest) / d) * stiff;
    const sa = (a.invMass / wSum) * diff;
    const sb = (b.invMass / wSum) * diff;
    if (!a.frozen) {
      a.x += dx * sa;
      a.y += dy * sa;
    }
    if (!b.frozen) {
      b.x -= dx * sb;
      b.y -= dy * sb;
    }
  }

  collideTerrain() {
    for (const p of this.particles) {
      if (p.frozen) continue;
      const ground = this.terrain.heightAt(p.x);
      if (p.y + p.radius > ground) {
        const impact = (p.y - p.py) * 60;
        p.y = ground - p.radius;
        // Ground friction: bleed horizontal motion, keep a little roll.
        const vx = p.x - p.px;
        p.px = p.x - vx * (1 - p.friction);
        // Deep sand zones drag hard: wheels sink and lose momentum.
        if (this.terrain.sandAt && this.terrain.sandAt(p.x)) {
          p.px = p.x - (p.x - p.px) * 0.45;
        }
        p.touching = true;
        if (impact > 260 && p.body) {
          this.events.push({ type: 'impact', body: p.body, x: p.x, y: p.y, power: impact });
        }
      }
      if (p.x < p.radius) p.x = p.radius;
      if (p.x > 3600 - p.radius) p.x = 3600 - p.radius;
      if (p.y > 1400) {
        p.y = 1400;
        p.py = 1400;
      }
    }
  }

  collideParticles() {
    // Spatial hash broadphase so a yard full of parts stays fast.
    const cell = 48;
    const grid = new Map();
    for (const p of this.particles) {
      const key = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`;
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      bucket.push(p);
    }
    const seen = new Set();
    for (const p of this.particles) {
      const cx = Math.floor(p.x / cell);
      const cy = Math.floor(p.y / cell);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oy = -1; oy <= 1; oy += 1) {
          const bucket = grid.get(`${cx + ox},${cy + oy}`);
          if (!bucket) continue;
          for (const q of bucket) {
            if (q === p || p.body === q.body) continue;
            const id = p < q ? `${p.x},${q.x}` : `${q.x},${p.x}`;
            if (seen.has(id)) continue;
            seen.add(id);
            const dx = q.x - p.x;
            const dy = q.y - p.y;
            const minD = p.radius + q.radius;
            const d2 = dx * dx + dy * dy;
            if (d2 >= minD * minD || d2 === 0) continue;
            const d = Math.sqrt(d2);
            const push = ((minD - d) / d) * 0.5;
            const wSum = p.invMass + q.invMass;
            if (wSum === 0) continue;
            if (!p.frozen) {
              p.x -= dx * push * (p.invMass / wSum) * 2 * 0.5;
              p.y -= dy * push * (p.invMass / wSum) * 2 * 0.5;
            }
            if (!q.frozen) {
              q.x += dx * push * (q.invMass / wSum) * 2 * 0.5;
              q.y += dy * push * (q.invMass / wSum) * 2 * 0.5;
            }
          }
        }
      }
    }
  }

  checkBreakage() {
    for (const c of this.constraints) {
      if (!c.alive || c.internal) continue;
      if (c.type === LINK_SPRING) continue;
      if (Math.abs(c.strain) > c.breakStrain) {
        c.alive = false;
        this.events.push({
          type: 'snap',
          x: (c.a.x + c.b.x) / 2,
          y: (c.a.y + c.b.y) / 2,
          a: c.a,
          b: c.b,
        });
      }
    }
    this.constraints = this.constraints.filter((c) => c.alive);
  }

  nearestParticle(x, y, excludeBody) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.particles) {
      if (excludeBody && p.body === excludeBody) continue;
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best ? { particle: best, dist: Math.sqrt(bestD) } : null;
  }
}
