// Game rules: modes, vehicle forces, delivery checks and scoring.
// Build mode edits a blueprint with physics frozen. Test mode builds live
// bodies from that blueprint and lets the player drive them to the flag.
import { SAVE_KEY, BLUEPRINT_KEY, STEP, clamp } from './config.js';
import { PhysicsWorld, LINK_WELD, LINK_HINGE, LINK_ROPE, LINK_SPRING } from './physics.js';
import { createPart, bodyCenter, bodyAngle, bodySpeed, partDef } from './parts.js';
import { LEVELS, Terrain } from './terrain.js';
import { Editor, starterBlueprint } from './editor.js';

export class Game {
  constructor() {
    this.editor = new Editor();
    this.mode = 'menu';
    this.levelIdx = 0;
    this.blueprint = starterBlueprint('hills1');
    this.world = null;
    this.bodies = [];
    this.crateBody = null;
    this.camera = { x: 0, y: 0, zoom: 1, follow: true };
    this.input = { left: false, right: false, thrust: false, brake: false };
    this.slowmo = false;
    this.paused = false;
    this.time = 0;
    this.delivered = false;
    this.cargoIntact = true;
    this.resultStars = 0;
    this.message = '';
    this.messageT = 0;
    this.particles = [];
    this.shake = 0;
    this.words = [];
    this.progress = loadProgress();
    this.blueprints = loadBlueprints();
    this.loadLevel(0, true);
  }

  get level() {
    return LEVELS[this.levelIdx];
  }

  loadLevel(idx, keepMode) {
    this.levelIdx = clamp(idx, 0, LEVELS.length - 1);
    const level = this.level;
    this.terrain = new Terrain(level);
    this.blueprint = starterBlueprint(level.id);
    this.editor.selection.clear();
    this.editor.undoStack.length = 0;
    this.editor.redoStack.length = 0;
    this.buildWorld(true);
    this.camera.x = Math.max(0, level.start.x - 420);
    this.camera.y = 0;
    this.camera.zoom = 1;
    this.delivered = false;
    this.cargoIntact = true;
    this.time = 0;
    if (!keepMode) this.mode = 'build';
    this.say(`${level.name} — ${level.hint}`);
  }

  say(text) {
    this.message = text;
    this.messageT = 6;
    const el = document.getElementById('status');
    if (el) el.textContent = text;
  }

  buildWorld(frozen) {
    this.world = new PhysicsWorld(this.terrain);
    this.bodies = [];
    this.blueprint.parts.forEach((item) => {
      const body = createPart(this.world, item.kind, item.x, item.y, item.angle || 0);
      body.bornAt = this.time;
      if (frozen) for (const p of body.particles) p.frozen = true;
      this.bodies.push(body);
      if (item.kind === 'crate') this.crateBody = body;
    });
    for (const link of this.blueprint.links) {
      const a = this.bodies[link.a];
      const b = this.bodies[link.b];
      if (!a || !b) continue;
      this.connectBodies(a, b, link.type);
    }
    // Any touching parts without an explicit link still hold together, so a
    // quickly stacked rig behaves the way the builder picture promises.
    for (let i = 0; i < this.bodies.length; i += 1) {
      for (let j = i + 1; j < this.bodies.length; j += 1) {
        const ca = bodyCenter(this.bodies[i]);
        const cb = bodyCenter(this.bodies[j]);
        if (Math.hypot(cb.x - ca.x, cb.y - ca.y) < 86) {
          const linked = this.world.constraints.some(
            (c) => (c.a.body === this.bodies[i] && c.b.body === this.bodies[j]) || (c.a.body === this.bodies[j] && c.b.body === this.bodies[i]),
          );
          if (!linked) this.connectBodies(this.bodies[i], this.bodies[j], 'weld');
        }
      }
    }
  }

  connectBodies(a, b, type) {
    const ca = bodyCenter(a);
    const cb = bodyCenter(b);
    const nearest = (body, x, y) => {
      let best = body.particles[0];
      let bestD = Infinity;
      for (const p of body.particles) {
        const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      return best;
    };
    const pa = nearest(a, cb.x, cb.y);
    const pb = nearest(b, ca.x, ca.y);
    if (type === 'hinge') {
      this.world.linkBetween(pa, pb, LINK_HINGE, 0.9);
    } else if (type === 'rope') {
      this.world.linkBetween(pa, pb, LINK_ROPE, 1.4);
    } else if (type === 'spring') {
      this.world.linkBetween(pa, pb, LINK_SPRING, 2.5);
    } else {
      this.world.linkBetween(pa, pb, LINK_WELD, 0.55);
      const pa2 = a.particles[(a.particles.indexOf(pa) + 1) % a.particles.length];
      const pb2 = b.particles[(b.particles.indexOf(pb) + 1) % b.particles.length];
      if (pa2 !== pa && pb2 !== pb) this.world.linkBetween(pa2, pb2, LINK_WELD, 0.55);
    }
  }

  startTest() {
    this.buildWorld(false);
    this.mode = 'test';
    this.time = 0;
    this.delivered = false;
    this.cargoIntact = true;
    this.say('Test run! A/D drive, W thrust, S brake. Deliver the crate to the green flag.');
  }

  backToBuild() {
    this.buildWorld(true);
    this.mode = 'build';
    this.say('Back in the builder. Adjust the rig, then TEST again.');
  }

  budgetSpent() {
    return this.editor.budgetOf(this.blueprint);
  }

  forcesFor(particle) {
    const body = particle.body;
    if (!body || this.mode !== 'test') return null;
    let fx = 0;
    let fy = 0;
    const drive = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    if (body.kind === 'motorwheel' && particle.touching && drive !== 0 && !this.input.brake) {
      fx += drive * 2600 * body.def.mass;
      body.spinVel = drive * 9;
    }
    if (body.kind === 'balloon' && !body.popped) {
      fy -= 1500 * body.def.mass * 1.35;
    }
    if (body.kind === 'rocket' && this.input.thrust && body.fuel > 0) {
      const ang = bodyAngle(body) - Math.PI / 2;
      const power = 5200 * body.def.mass;
      fx += Math.cos(ang) * power;
      fy += Math.sin(ang) * power;
      if (particle === body.particles[0]) body.fuel = Math.max(0, body.fuel - STEP * 22);
    }
    if (body.kind === 'propeller' && this.input.thrust) {
      const ang = bodyAngle(body);
      const power = 2400 * body.def.mass;
      fx += Math.cos(ang) * power;
      fy += Math.sin(ang) * power - 500 * body.def.mass;
      body.spinVel = 22;
    }
    if (body.kind === 'wing') {
      const v = particle.velocity(STEP);
      const lift = clamp(-v.vx * 2.4, -1400, 1400) * body.def.mass;
      fy += lift * 0.6;
      fx += -v.vx * 0.4 * body.def.mass;
    }
    if (this.input.brake && particle.touching) {
      const v = particle.velocity(STEP);
      fx += -v.vx * 6 * body.def.mass;
    }
    if (fx === 0 && fy === 0) return null;
    return { fx, fy };
  }

  step(dt) {
    if (this.messageT > 0) this.messageT -= dt;
    if (this.mode !== 'test' || this.paused) return;
    const scale = this.slowmo ? 0.25 : 1;
    const sub = dt * scale;
    this.time += sub;
    this.world.clearEvents();
    this.world.step(sub, (p) => this.forcesFor(p));
    this.handleEvents();
    this.spawnMotionFx();
    this.updateParticles(sub);
    this.updateCamera(sub);
    this.checkDelivery();
  }

  handleEvents() {
    for (const ev of this.world.events) {
      if (ev.type === 'snap') {
        this.burst(ev.x, ev.y, 10, '#c9a35c', 170, 'splinter');
        this.burst(ev.x, ev.y, 5, '#ffe66d', 210, 'spark');
        this.puff(ev.x, ev.y, 4, 'rgba(190,160,120,0.55)', 'dust');
        this.word(ev.x, ev.y, 'SNAP!', '#e76f51');
        if (this.onSound) this.onSound('snap');
      }
      if (ev.type === 'impact') {
        const kind = ev.body.kind;
        this.puff(ev.x, ev.y, 5, 'rgba(196,164,120,0.5)', 'dust');
        this.burst(ev.x, ev.y, 4, kind === 'steelblock' || kind === 'beam' ? '#cfd8dc' : '#d9c7a7', 120, 'chip');
        if (this.onSound) this.onSound(kind === 'steelblock' || kind === 'beam' ? 'metal' : 'wood');
        if (kind === 'tnt' && ev.power > 520 && !ev.body.exploded) this.explode(ev.body);
        if (kind === 'crate' && ev.power > 780) this.cargoIntact = false;
        if (kind === 'balloon' && ev.power > 700 && !ev.body.popped) {
          ev.body.popped = true;
          this.word(ev.x, ev.y, 'POP!', '#ff5d73');
          if (this.onSound) this.onSound('pop');
        }
      }
    }
  }

  explode(body) {
    body.exploded = true;
    const c = bodyCenter(body);
    this.shake = 14;
    this.burst(c.x, c.y, 42, '#ff8c42', 340, 'spark');
    this.burst(c.x, c.y, 16, '#ffe66d', 260, 'spark');
    this.puff(c.x, c.y - 8, 14, 'rgba(90,90,90,0.55)', 'smoke');
    this.word(c.x, c.y, 'BOOM!', '#ef476f');
    if (this.onSound) this.onSound('boom');
    for (const p of this.world.particles) {
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 230 && d > 1) {
        const push = ((230 - d) / 230) * 26;
        p.px -= (dx / d) * push;
        p.py -= (dy / d) * push;
      }
    }
  }

  burst(x, y, n, color, speed, kind) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.5 + Math.random() * 0.6, color, size: 2 + Math.random() * 4, kind: kind || 'chip' });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  puff(x, y, n, color, kind) {
    for (let i = 0; i < n; i += 1) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 46,
        vy: -14 - Math.random() * 26,
        life: 0.45 + Math.random() * 0.5,
        color,
        size: 5 + Math.random() * 7,
        kind,
      });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  word(x, y, text, color) {
    this.words.push({ x, y, text, color, life: 0.9 });
    if (this.words.length > 8) this.words.shift();
  }

  // Ambient motion effects: dust kicked up by rolling wheels and splashes
  // where bodies meet water. Purely visual; physics is untouched.
  spawnMotionFx() {
    for (const body of this.bodies) {
      const p = body.particles[0];
      if (!p) continue;
      if (body.kind === 'wheel' || body.kind === 'bigwheel' || body.kind === 'motorwheel') {
        if (p.touching && bodySpeed(body, STEP) > 65 && Math.random() < 0.4) {
          this.puff(p.x, p.y + (body.def.r || 20) - 4, 1, 'rgba(196,164,120,0.45)', 'dust');
        }
      }
      if (p.inWater && bodySpeed(body, STEP) > 150 && Math.random() < 0.22) {
        this.burst(p.x, this.level.waterY - 4, 3, '#bde0fe', 130, 'splash');
      }
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      if (p.kind === 'dust' || p.kind === 'smoke') {
        p.vy -= 26 * dt;
        p.vx *= 0.985;
        p.size += 16 * dt;
      } else if (p.kind === 'splash') {
        p.vy += 520 * dt;
      } else {
        p.vy += 420 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const w of this.words) {
      w.life -= dt;
      w.y -= 34 * dt;
    }
    this.words = this.words.filter((w) => w.life > 0);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
  }

  updateCamera(dt) {
    if (!this.camera.follow || !this.crateBody) return;
    const c = bodyCenter(this.crateBody);
    const targetX = clamp(c.x - 560, 0, 2320);
    this.camera.x += (targetX - this.camera.x) * Math.min(1, dt * 3.2);
  }

  checkDelivery() {
    if (this.delivered || !this.crateBody || this.level.id === 'free') return;
    const c = bodyCenter(this.crateBody);
    const flag = this.level.flag;
    const near = Math.hypot(c.x - flag.x, c.y - flag.y) < 110;
    const slow = bodySpeed(this.crateBody, STEP) < 170;
    if (near && slow) {
      this.delivered = true;
      const spent = this.budgetSpent();
      let stars = 1;
      if (spent <= this.level.par) stars += 1;
      if (this.cargoIntact) stars += 1;
      this.resultStars = stars;
      this.mode = 'result';
      this.burst(flag.x, flag.y - 30, 46, '#06d6a0', 300, 'confetti');
      this.burst(flag.x, flag.y - 30, 34, '#ffd166', 250, 'confetti');
      this.burst(flag.x, flag.y - 30, 24, '#ef476f', 220, 'confetti');
      if (this.onSound) this.onSound('win');
      const prev = this.progress[this.level.id] || 0;
      if (stars > prev) this.progress[this.level.id] = stars;
      saveProgress(this.progress);
      this.say(`Delivered! ${stars} star${stars === 1 ? '' : 's'} — spent ${spent} of ${this.level.budget} bolts.`);
    }
  }

  saveBlueprint(name) {
    this.blueprints[name] = JSON.parse(JSON.stringify(this.blueprint));
    try {
      localStorage.setItem(BLUEPRINT_KEY, JSON.stringify(this.blueprints));
    } catch {
      // Storage can be unavailable; the in-memory copy still works this session.
    }
  }

  loadBlueprint(name) {
    const bp = this.blueprints[name];
    if (!bp) return false;
    this.editor.pushUndo(this.blueprint);
    this.blueprint = JSON.parse(JSON.stringify(bp));
    this.buildWorld(true);
    return true;
  }

  unlocked(idx) {
    if (idx === 0 || LEVELS[idx].id === 'free') return true;
    return (this.progress[LEVELS[idx - 1].id] || 0) > 0;
  }
}

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // Progress stays in memory when storage is blocked.
  }
}

function loadBlueprints() {
  try {
    return JSON.parse(localStorage.getItem(BLUEPRINT_KEY) || '{}');
  } catch {
    return {};
  }
}

export { partDef };
