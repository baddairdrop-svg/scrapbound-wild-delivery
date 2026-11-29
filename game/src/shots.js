// Screenshot scenes behind ?shot=cover|builder|crash|result.
// Each scene builds a real vehicle with the game's own parts and steps the
// real physics for a fixed number of steps, so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';

function run(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) game.step(STEP);
}

function vehicleBlueprint(kind) {
  if (kind === 'flyer') {
    return {
      parts: [
        { kind: 'plank', x: 1500, y: 430, angle: 0 },
        { kind: 'balloon', x: 1445, y: 368, angle: 0 },
        { kind: 'balloon', x: 1555, y: 368, angle: 0 },
        { kind: 'propeller', x: 1432, y: 430, angle: 0 },
        { kind: 'crate', x: 1500, y: 392, angle: 0 },
        { kind: 'wheel', x: 1462, y: 466, angle: 0 },
        { kind: 'wheel', x: 1542, y: 466, angle: 0 },
        { kind: 'weight', x: 1500, y: 462, angle: 0 },
      ],
      links: [
        { a: 0, b: 1, type: 'rope' },
        { a: 0, b: 2, type: 'rope' },
        { a: 0, b: 3, type: 'weld' },
        { a: 0, b: 4, type: 'weld' },
        { a: 0, b: 5, type: 'weld' },
        { a: 0, b: 6, type: 'weld' },
        { a: 0, b: 7, type: 'weld' },
      ],
    };
  }
  if (kind === 'rocket') {
    return {
      parts: [
        { kind: 'plank', x: 1350, y: 500, angle: 0 },
        { kind: 'motorwheel', x: 1310, y: 536, angle: 0 },
        { kind: 'wheel', x: 1392, y: 534, angle: 0 },
        { kind: 'rocket', x: 1350, y: 462, angle: 0.5 },
        { kind: 'crate', x: 1380, y: 462, angle: 0 },
        { kind: 'tnt', x: 1280, y: 520, angle: 0 },
      ],
      links: [
        { a: 0, b: 1, type: 'weld' },
        { a: 0, b: 2, type: 'weld' },
        { a: 0, b: 3, type: 'weld' },
        { a: 0, b: 4, type: 'weld' },
      ],
    };
  }
  return {
    parts: [
      { kind: 'plank', x: 320, y: 500, angle: 0 },
      { kind: 'motorwheel', x: 282, y: 536, angle: 0 },
      { kind: 'wheel', x: 360, y: 534, angle: 0 },
      { kind: 'crate', x: 320, y: 462, angle: 0 },
    ],
    links: [
      { a: 0, b: 1, type: 'weld' },
      { a: 0, b: 2, type: 'weld' },
      { a: 0, b: 3, type: 'weld' },
    ],
  };
}

export function stageShot(game, shot) {
  game.particles.length = 0;
  game.words.length = 0;
  if (shot === 'cover') {
    game.loadLevel(10);
    game.blueprint = vehicleBlueprint('flyer');
    game.startTest();
    game.input.thrust = true;
    run(game, 0.85);
    game.camera.follow = false;
    if (game.crateBody) {
      const c = game.crateBody.particles[0];
      game.camera.x = Math.max(0, Math.min(2320, c.x - 620));
    }
    game.say('Island Ferry — balloon rig mid-flight with cargo aboard.');
    return;
  }
  if (shot === 'builder') {
    game.loadLevel(0);
    game.blueprint = {
      parts: [
        { kind: 'plank', x: 420, y: 500, angle: 0 },
        { kind: 'motorwheel', x: 382, y: 536, angle: 0 },
        { kind: 'bigwheel', x: 466, y: 530, angle: 0 },
        { kind: 'woodblock', x: 420, y: 460, angle: 0 },
        { kind: 'crate', x: 420, y: 416, angle: 0 },
        { kind: 'balloon', x: 500, y: 430, angle: 0 },
        { kind: 'rocket', x: 478, y: 492, angle: 0.4 },
      ],
      links: [
        { a: 0, b: 1, type: 'weld' },
        { a: 0, b: 2, type: 'weld' },
        { a: 0, b: 3, type: 'weld' },
        { a: 3, b: 4, type: 'weld' },
        { a: 0, b: 5, type: 'rope' },
        { a: 0, b: 6, type: 'weld' },
      ],
    };
    game.buildWorld(true);
    game.mode = 'build';
    game.camera.x = 0;
    game.camera.follow = false;
    game.say('Builder — pick parts, snap them together, then TEST.');
    return;
  }
  if (shot === 'crash') {
    game.loadLevel(6);
    game.blueprint = vehicleBlueprint('rocket');
    game.startTest();
    game.input.thrust = true;
    game.input.right = true;
    run(game, 1.1);
    game.input.thrust = false;
    run(game, 0.7);
    game.camera.follow = false;
    if (game.crateBody) {
      const c = game.crateBody.particles[0];
      game.camera.x = Math.max(0, Math.min(2320, c.x - 640));
    }
    game.say('Canyon Jump — rocket rig breaking up over the gap.');
    return;
  }
  if (shot === 'result') {
    game.loadLevel(0);
    // Stage the winning cart parked at the flag: a fresh upright rig settled
    // for a few steps reads clearly beside the result panel.
    const flag = game.level.flag;
    const ground = game.terrain.heightAt(flag.x);
    game.blueprint = {
      parts: [
        { kind: 'plank', x: flag.x, y: ground - 62, angle: 0 },
        { kind: 'motorwheel', x: flag.x - 38, y: ground - 26, angle: 0 },
        { kind: 'wheel', x: flag.x + 40, y: ground - 28, angle: 0 },
        { kind: 'crate', x: flag.x, y: ground - 100, angle: 0 },
      ],
      links: [
        { a: 0, b: 1, type: 'weld' },
        { a: 0, b: 2, type: 'weld' },
        { a: 0, b: 3, type: 'weld' },
      ],
    };
    game.startTest();
    run(game, 0.35);
    game.time = 4.2;
    game.delivered = true;
    game.resultStars = 3;
    game.mode = 'result';
    // Frame the flag rig to the right of the result panel so the delivered
    // vehicle stays visible in the screenshot.
    game.camera.x = 720;
    game.camera.follow = false;
    game.burst(flag.x, flag.y - 40, 50, '#06d6a0', 280);
    game.burst(flag.x, flag.y - 40, 30, '#ffd166', 220);
    game.say('Delivered! Three stars — thrifty and intact.');
    return;
  }
  game.mode = 'menu';
}
