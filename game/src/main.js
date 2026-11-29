// Boot and main loop for SCRAPBOUND: WILD DELIVERY.
// Fixed-step simulation with an accumulator keeps physics steady on any
// refresh rate. ?shot=cover|builder|crash|result stages a deterministic
// screenshot scene instead of the menu.
import { VIEW_W, VIEW_H, STEP } from './config.js';
import { Game } from './game.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(VIEW_W * dpr);
  canvas.height = Math.round(VIEW_H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const game = new Game();
const sound = new SoundBank();
game.onSound = (name) => sound.play(name);
const input = new Input(canvas, game, sound);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(game, shot);
  // Screenshot scenes render one settled frame; keep drawing so the capture
  // tool always sees the staged moment. Physics is held by not stepping in
  // the draw loop below, so paused stays false and no PAUSED banner shows.
  game.paused = false;
  const drawShot = () => {
    render(ctx, game, input.mouse);
    requestAnimationFrame(drawShot);
  };
  requestAnimationFrame(drawShot);
} else {
  game.mode = 'menu';
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      game.step(STEP);
      acc -= STEP;
    }
    render(ctx, game, input.mouse);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Exposed for local play-testing in the browser console.
window.scrapbound = { game, sound, input };
