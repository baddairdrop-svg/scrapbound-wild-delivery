// Cartoon renderer: layered world, textured parts, particles and UI.
// Everything is drawn with canvas paths at play time — no image files — so
// screenshots are genuine renders of this code and the game stays offline.
import { VIEW_W, VIEW_H, COLORS, clamp } from './config.js';
import { PARTS, LINK_TOOLS, partDef } from './parts.js';
import { bodyCenter, bodyAngle } from './parts.js';
import { WORLDS, LEVELS } from './terrain.js';
import { ACHIEVEMENTS } from './achievements.js';

export const PALETTE_X = 10;
export const PALETTE_Y = 86;
export const PALETTE_W = 214;
export const PALETTE_ROW = 36;
export const PALETTE_COLS = 2;
export const PALETTE_CELL_W = 104;

export function paletteRows() {
  return Math.ceil(PARTS.length / PALETTE_COLS);
}

export function paletteRect(index) {
  const col = index % PALETTE_COLS;
  const row = Math.floor(index / PALETTE_COLS);
  return { x: PALETTE_X + col * (PALETTE_CELL_W + 6), y: PALETTE_Y + row * PALETTE_ROW, w: PALETTE_CELL_W, h: 32 };
}

export function topButtons(game) {
  return [
    { id: 'test', label: game.mode === 'test' ? '■ BUILD' : '▶ TEST', x: 1030, y: 12, w: 118, h: 40 },
    { id: 'levels', label: 'LEVELS', x: 1156, y: 12, w: 112, h: 40 },
    { id: 'menu', label: 'MENU', x: 12, y: 12, w: 86, h: 40 },
    { id: 'help', label: '? HELP', x: 106, y: 12, w: 86, h: 40 },
  ];
}

export function driveButtons() {
  return [
    { id: 'left', label: '◀', x: 1020, y: 640, w: 62, h: 58 },
    { id: 'thrust', label: '▲', x: 1090, y: 640, w: 62, h: 58 },
    { id: 'right', label: '▶', x: 1160, y: 640, w: 62, h: 58 },
    { id: 'brake', label: 'STOP', x: 1090, y: 574, w: 62, h: 52 },
  ];
}

export function render(ctx, game, mouse) {
  const pal = WORLDS[game.level.world];
  const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, game, pal);
  ctx.save();
  ctx.translate(-game.camera.x * game.camera.zoom, -game.camera.y);
  ctx.scale(game.camera.zoom, game.camera.zoom);
  drawTerrain(ctx, game, pal);
  drawFlag(ctx, game);
  drawLinks(ctx, game);
  for (const body of game.bodies) drawBody(ctx, game, body);
  drawPip(ctx, game);
  drawParticles(ctx, game);
  drawWords(ctx, game);
  if (game.mode === 'build') drawGhost(ctx, game, mouse);
  ctx.restore();
  ctx.restore();
  drawHud(ctx, game);
  if (game.mode === 'build' || game.mode === 'test') drawPalette(ctx, game);
  if (game.mode === 'test') drawDriveButtons(ctx, game);
  if (game.mode === 'menu') drawMenu(ctx, game);
  if (game.mode === 'levels') drawLevels(ctx, game);
  if (game.mode === 'help') drawHelp(ctx, game);
  if (game.mode === 'achievements') drawAchievements(ctx, game);
  if (game.mode === 'result') drawResult(ctx, game);
  if (game.banner) drawAchievementBanner(ctx, game);
  if (game.paused && game.mode === 'test') drawCenterNote(ctx, 'PAUSED — P to resume');
}

function drawSky(ctx, game, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(1, pal.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(1120, 96, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,243,176,0.35)';
  ctx.beginPath();
  ctx.arc(1120, 96, 74, 0, Math.PI * 2);
  ctx.fill();
  // Wind streaks on windy levels: fast pale dashes blowing against
  // the direction of travel so the headwind is visible.
  if (game.level.wind) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2.5;
    const dir = game.level.wind < 0 ? -1 : 1;
    for (let i = 0; i < 7; i += 1) {
      const y = 120 + i * 62;
      const speed = 260 + i * 30;
      let x = ((game.time * speed * dir + i * 340) % (VIEW_W + 240)) - 120;
      if (x < -120) x += VIEW_W + 240;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * 46, y);
      ctx.stroke();
    }
  }
  ctx.fill();
  const t = game.time;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const cloud of game.terrain.decor.clouds) {
    const x = ((cloud.x + t * cloud.v - game.camera.x * 0.25) % 1400 + 1400) % 1400 - 80;
    drawCloud(ctx, x, cloud.y, cloud.s);
  }
  // Two ridge silhouettes for depth: far pale layer, nearer richer layer.
  ctx.fillStyle = pal.far;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  for (let x = 0; x <= VIEW_W; x += 80) {
    const wx = x + game.camera.x * 0.3;
    ctx.lineTo(x, 470 - Math.abs(Math.sin(wx * 0.004)) * 130);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = pal.near;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.moveTo(0, 540);
  for (let x = 0; x <= VIEW_W; x += 64) {
    const wx = x + game.camera.x * 0.55;
    ctx.lineTo(x, 540 - Math.abs(Math.sin(wx * 0.006 + 1.7)) * 84);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawCloud(ctx, x, y, s) {
  // Soft shaded underside first, then bright puffs on top.
  ctx.fillStyle = 'rgba(160,190,215,0.55)';
  ctx.beginPath();
  ctx.arc(x + 4 * s, y + 6 * s, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 30 * s, y + 2 * s, 27 * s, 0, Math.PI * 2);
  ctx.arc(x + 58 * s, y + 6 * s, 19 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 26 * s, y - 7 * s, 28 * s, 0, Math.PI * 2);
  ctx.arc(x + 56 * s, y, 20 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawTerrain(ctx, game, pal) {
  const pts = game.terrain.points;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(3600, 900);
  ctx.lineTo(0, 900);
  ctx.closePath();
  ctx.fillStyle = pal.dirt;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineWidth = 16;
  ctx.strokeStyle = pal.ground;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.stroke();
  // Deterministic ground texture: dirt speckles, embedded stones and
  // grass tufts along the surface. Positions come from a fixed hash of x,
  // so the pattern never flickers between frames.
  const camL = Math.max(0, game.camera.x - 80);
  const camR = Math.min(3600, game.camera.x + VIEW_W + 80);
  for (let x = Math.floor(camL / 46) * 46; x < camR; x += 46) {
    const h1 = Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1;
    const gy = game.terrain.heightAt(x + 20);
    if (h1 > 0.35) {
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      ctx.beginPath();
      ctx.ellipse(x + 8 + h1 * 26, gy + 26 + h1 * 30, 7 + h1 * 8, 4 + h1 * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const dry = !(game.level.waterY !== null && gy > game.level.waterY);
    if (game.level.world === 'hills' && h1 > 0.45 && dry) {
      ctx.strokeStyle = '#4e9b3a';
      ctx.lineWidth = 2;
      const tx = x + 6 + h1 * 30;
      for (let b = -1; b <= 1; b += 1) {
        ctx.beginPath();
        ctx.moveTo(tx + b * 4, gy - 6);
        ctx.quadraticCurveTo(tx + b * 6, gy - 16, tx + b * 8, gy - 20 - h1 * 6);
        ctx.stroke();
      }
    }
    if (game.level.world === 'canyon' && h1 > 0.5) {
      // Sun-baked cracks and pebbles.
      ctx.strokeStyle = 'rgba(90,55,25,0.45)';
      ctx.lineWidth = 1.5;
      const cx = x + 10 + h1 * 24;
      ctx.beginPath();
      ctx.moveTo(cx, gy + 8);
      ctx.lineTo(cx + 7, gy + 14);
      ctx.lineTo(cx + 13, gy + 12);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,230,200,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx + 18, gy + 20, 4, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (game.level.world === 'islands' && h1 > 0.5 && dry) {
      // Sand sparkle and tiny shells.
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(x + 12 + h1 * 22, gy + 10 + h1 * 12, 1.8, 0, Math.PI * 2);
      ctx.arc(x + 26 - h1 * 10, gy + 16, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,180,200,0.7)';
      ctx.beginPath();
      ctx.ellipse(x + 20, gy + 6, 3.4, 2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Deep sand zones: pale loose-sand band along the surface so players
  // can see where the drag is.
  for (const z of game.level.sandZones || []) {
    ctx.strokeStyle = 'rgba(250,230,180,0.85)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    for (let x = z.x1; x <= z.x2; x += 40) {
      const gy = game.terrain.heightAt(x);
      if (x === z.x1) ctx.moveTo(x, gy - 2);
      else ctx.lineTo(x, gy - 2);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(180,140,80,0.6)';
    for (let x = z.x1 + 20; x < z.x2; x += 55) {
      const h1 = Math.abs(Math.sin(x * 7.13) * 29173.1) % 1;
      ctx.beginPath();
      ctx.ellipse(x + h1 * 20, game.terrain.heightAt(x) - 3, 6 + h1 * 6, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Start pad.
  const s = game.level.start;
  ctx.fillStyle = '#8d6e63';
  ctx.fillRect(s.x - 110, game.terrain.heightAt(s.x) - 8, 220, 10);
  ctx.fillStyle = '#5d4037';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START', s.x, game.terrain.heightAt(s.x) - 16);
  // Decorations.
  for (const item of game.terrain.decor.items) {
    const y = game.terrain.heightAt(item.x);
    if (game.level.waterY !== null && y > game.level.waterY) continue;
    drawDecor(ctx, item, y, game.level.world);
  }
  if (game.level.waterY !== null) drawWater(ctx, game);
}

function drawDecor(ctx, item, y, world) {
  ctx.save();
  ctx.translate(item.x, y);
  ctx.scale(item.s, item.s);
  if (world === 'canyon') {
    if (item.kind === 1) {
      // Rock spire with strata bands and a lit face.
      ctx.fillStyle = '#b07a4a';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-9, -38);
      ctx.lineTo(-3, -52);
      ctx.lineTo(7, -44);
      ctx.lineTo(13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c98d5a';
      ctx.beginPath();
      ctx.moveTo(-9, -38);
      ctx.lineTo(-3, -52);
      ctx.lineTo(7, -44);
      ctx.lineTo(4, -30);
      ctx.lineTo(-6, -28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,55,25,0.5)';
      ctx.lineWidth = 2;
      for (const sy of [-14, -24, -34]) {
        ctx.beginPath();
        ctx.moveTo(-11 + (sy + 34) * 0.1, sy);
        ctx.lineTo(11 - (sy + 34) * 0.1, sy - 2);
        ctx.stroke();
      }
    } else if (item.kind === 2) {
      // Dry bush / tumbleweed tuft.
      ctx.strokeStyle = '#a98a56';
      ctx.lineWidth = 2;
      for (let i = 0; i < 7; i += 1) {
        const a = -0.4 - i * 0.28;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a) * 10, -10, Math.cos(a) * 18, -16 - (i % 3) * 4);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a5a33';
      ctx.beginPath();
      ctx.ellipse(10, -3, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 3) {
      // Pebble cluster.
      ctx.fillStyle = '#a9714b';
      ctx.beginPath();
      ctx.ellipse(-8, -4, 10, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(8, -3, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,230,200,0.5)';
      ctx.beginPath();
      ctx.ellipse(-10, -7, 5, 2.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Saguaro cactus with arms and a flower.
      ctx.fillStyle = '#3d8b5f';
      roundRect(ctx, -6, -46, 12, 46, 6);
      ctx.fill();
      roundRect(ctx, -17, -34, 8, 20, 4);
      ctx.fill();
      ctx.fillRect(-17, -20, 12, 7);
      roundRect(ctx, 9, -40, 8, 24, 4);
      ctx.fill();
      ctx.fillRect(5, -22, 12, 7);
      ctx.strokeStyle = 'rgba(20,70,45,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(0, -4);
      ctx.stroke();
      ctx.fillStyle = '#ff5d73';
      ctx.beginPath();
      ctx.arc(0, -49, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, -49, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (world === 'islands') {
    if (item.kind === 1) {
      // Beach grass tuft.
      ctx.strokeStyle = '#4e9b3a';
      ctx.lineWidth = 2.5;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 5, 0);
        ctx.quadraticCurveTo(i * 7, -14, i * 10, -22 - Math.abs(i) * -2);
        ctx.stroke();
      }
    } else if (item.kind === 2) {
      // Shells and a starfish on the sand.
      ctx.fillStyle = '#ffd6e0';
      ctx.beginPath();
      ctx.ellipse(-8, -3, 7, 4, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.ellipse(6, -2, 5, 3, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8c42';
      ctx.save();
      ctx.translate(14, -4);
      ctx.rotate(0.5);
      for (let i = 0; i < 5; i += 1) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -6, 2.6, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (item.kind === 3) {
      // Smooth beach rock.
      ctx.fillStyle = '#b8c4c0';
      ctx.beginPath();
      ctx.ellipse(0, -5, 16, 9, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-5, -10, 8, 3.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Palm: curved ringed trunk, layered fronds, coconuts.
      ctx.strokeStyle = '#8a6a45';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(3, -26, 14, -44);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(90,64,40,0.6)';
      ctx.lineWidth = 1.5;
      for (const t of [0.25, 0.5, 0.75]) {
        const px = 3 * t + 11 * t * t;
        const py = -26 * t - 18 * t * t;
        ctx.beginPath();
        ctx.moveTo(px - 4, py);
        ctx.lineTo(px + 4, py - 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#2a9d8f';
      ctx.lineWidth = 4;
      for (const [ex, ey, cx2, cy2] of [[-16, -58, -2, -52], [2, -64, 10, -54], [22, -62, 18, -52], [34, -50, 22, -46], [30, -38, 20, -42]]) {
        ctx.beginPath();
        ctx.moveTo(14, -44);
        ctx.quadraticCurveTo(cx2, cy2, ex, ey);
        ctx.stroke();
      }
      ctx.fillStyle = '#6a4c2f';
      ctx.beginPath();
      ctx.arc(11, -41, 4, 0, Math.PI * 2);
      ctx.arc(18, -40, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.kind === 1) {
    // Bush with berries.
    ctx.fillStyle = '#357a3d';
    ctx.beginPath();
    ctx.arc(-10, -10, 13, 0, Math.PI * 2);
    ctx.arc(8, -13, 15, 0, Math.PI * 2);
    ctx.arc(0, -20, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57b25e';
    ctx.beginPath();
    ctx.arc(-4, -22, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef476f';
    for (const [bx, by] of [[-12, -14], [4, -10], [12, -20], [-2, -26]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.kind === 2) {
    // Flower patch.
    ctx.strokeStyle = '#4e9b3a';
    ctx.lineWidth = 2;
    const cols = ['#ff5d73', '#ffd166', '#ffffff', '#c77dff'];
    for (let i = 0; i < 4; i += 1) {
      const fx = -14 + i * 9;
      ctx.beginPath();
      ctx.moveTo(fx, 0);
      ctx.lineTo(fx + 2, -12 - (i % 2) * 5);
      ctx.stroke();
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.arc(fx + 2, -14 - (i % 2) * 5, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb703';
      ctx.beginPath();
      ctx.arc(fx + 2, -14 - (i % 2) * 5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.kind === 3) {
    // Rock cluster.
    ctx.fillStyle = '#9aa5a1';
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(-10, -13);
    ctx.lineTo(2, -17);
    ctx.lineTo(14, -8);
    ctx.lineTo(16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-10, -13);
    ctx.lineTo(2, -17);
    ctx.lineTo(6, -10);
    ctx.lineTo(-4, -8);
    ctx.closePath();
    ctx.fill();
  } else {
    // Tree: tapered trunk, layered canopy with a lit top.
    ctx.fillStyle = '#6a4c2f';
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(-3, -30);
    ctx.lineTo(3, -30);
    ctx.lineTo(5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2f7d3b';
    ctx.beginPath();
    ctx.arc(-13, -36, 15, 0, Math.PI * 2);
    ctx.arc(13, -38, 16, 0, Math.PI * 2);
    ctx.arc(0, -52, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4caf50';
    ctx.beginPath();
    ctx.arc(-5, -54, 12, 0, Math.PI * 2);
    ctx.arc(9, -44, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(-8, -58, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWater(ctx, game) {
  const y = game.level.waterY;
  const t = game.time;
  ctx.fillStyle = 'rgba(58,174,216,0.78)';
  ctx.fillRect(0, y, 3600, 320);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= 3600; x += 40) {
    const yy = y + Math.sin(x * 0.02 + t * 2.2) * 3;
    if (x === 0) ctx.moveTo(x, yy);
    else ctx.lineTo(x, yy);
  }
  ctx.stroke();
}

function drawFlag(ctx, game) {
  const f = game.level.flag;
  const ground = game.terrain.heightAt(f.x);
  const wave = Math.sin(game.time * 3) * 4;
  ctx.strokeStyle = '#37474f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(f.x, ground);
  ctx.lineTo(f.x, ground - 130);
  ctx.stroke();
  ctx.fillStyle = COLORS.flag;
  ctx.beginPath();
  ctx.moveTo(f.x, ground - 130);
  ctx.lineTo(f.x + 62 + wave, ground - 112);
  ctx.lineTo(f.x, ground - 94);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,214,160,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(f.x, ground - 4, 96, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0b5e46';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DELIVER HERE', f.x, ground - 144);
}

function drawBolt(ctx, x, y, r) {
  // Hex nut with a centre dot — the mechanical joint marker.
  ctx.fillStyle = '#37474f';
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3 + 0.3;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eceff1';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
}

function drawLinks(ctx, game) {
  if (!game.world) return;
  for (const c of game.world.constraints) {
    if (c.internal) continue;
    const strain = clamp(Math.abs(c.strain) / 0.55, 0, 1);
    const ax = c.a.x;
    const ay = c.a.y;
    const bx = c.b.x;
    const by = c.b.y;
    if (c.type === 'spring') {
      // Proper coil: zigzag across the link axis, like a suspension spring.
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      ctx.strokeStyle = '#7c4dff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      const coils = 6;
      for (let i = 1; i < coils; i += 1) {
        const t = i / coils;
        const off = (i % 2 === 0 ? -1 : 1) * 7;
        ctx.lineTo(ax + dx * t + nx * off, ay + dy * t + ny * off);
      }
      ctx.lineTo(bx, by);
      ctx.stroke();
    } else if (c.type === 'rope') {
      // Twisted rope: two offset dashed strands.
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#8d6e63';
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.strokeStyle = '#a1887f';
      ctx.lineDashOffset = 5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    } else if (c.type === 'hinge') {
      ctx.strokeStyle = '#ffb703';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      // Hinge pin: gold ring with dark centre at the midpoint.
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      ctx.fillStyle = '#ffb703';
      ctx.beginPath();
      ctx.arc(mx, my, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#37474f';
      ctx.beginPath();
      ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Weld: steel bar with dark outline and a bright core; heats up
      // orange then red as strain grows.
      const col = strain > 0.75 ? '#ef476f' : strain > 0.4 ? '#ff9f1c' : '#78909c';
      ctx.strokeStyle = '#263238';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    drawBolt(ctx, ax, ay, 5);
    drawBolt(ctx, bx, by, 5);
  }
}

function drawBody(ctx, game, body) {
  const c = bodyCenter(body);
  const ang = bodyAngle(body);
  const def = body.def;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(ang);
  // Soft contact shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  ctx.ellipse(0, (def.h || def.r * 2 || 30) / 2 + 6, (def.w || def.r * 2 || 30) * 0.55, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (body.kind === 'woodblock' || body.kind === 'plank') drawWood(ctx, def.w, def.h);
  else if (body.kind === 'steelblock' || body.kind === 'beam') drawSteel(ctx, def.w, def.h);
  else if (body.kind === 'wheel' || body.kind === 'bigwheel' || body.kind === 'motorwheel') drawWheel(ctx, body, def.r);
  else if (body.kind === 'balloon') drawBalloon(ctx, body, def.r);
  else if (body.kind === 'rocket') drawRocket(ctx, game, body, def);
  else if (body.kind === 'propeller') drawPropeller(ctx, game, body, def.r);
  else if (body.kind === 'wing') drawWing(ctx, def.w, def.h);
  else if (body.kind === 'crate') drawCrate(ctx, def.w, def.h, game.cargoIntact);
  else if (body.kind === 'tnt') drawTnt(ctx, def.r, body.exploded);
  else if (body.kind === 'weight') drawWeight(ctx, def.w, def.h);
  else if (body.kind === 'float') drawFloat(ctx, def.w, def.h);
  else if (body.kind === 'engine') drawEngine(ctx, game, body, def.w, def.h);
  else if (body.kind === 'fan') drawFan(ctx, game, body, def.r);
  else if (body.kind === 'seat') drawSeat(ctx, def.w, def.h);
  else if (body.kind === 'brake') drawBrake(ctx, body, def.r);
  else if (body.kind === 'suspension') drawSuspension(ctx, body, def);
  else if (body.kind === 'steering') drawSteering(ctx, def.w, def.h);
  else if (body.kind === 'piston') drawPiston(ctx, body);
  ctx.restore();
}

function drawEngine(ctx, game, body, w, h) {
  // Cast block with exhaust stacks, a gauge and a flywheel that spins
  // while the rig is driving.
  ctx.fillStyle = '#546e7a';
  roundRect(ctx, -w / 2, -h / 2, w, h, 5);
  ctx.fill();
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#37474f';
  ctx.fillRect(-w / 2 + 5, -h / 2 - 7, 7, 8);
  ctx.fillRect(-w / 2 + 15, -h / 2 - 7, 7, 8);
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(-w / 2 + 4, -3, w - 8, 5);
  const spinning = game.mode === 'test' && (game.input.left || game.input.right);
  const a = spinning ? game.time * 14 : 0.6;
  ctx.strokeStyle = '#eceff1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2 - 11, 2, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 11, 2);
  ctx.lineTo(w / 2 - 11 + Math.cos(a) * 7, 2 + Math.sin(a) * 7);
  ctx.stroke();
  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.arc(-w / 2 + 10, 6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.arc(-w / 2 + 10, 6, 1.8, 0, Math.PI * 2);
  ctx.fill();
  drawBolt(ctx, -w / 2 + 4, -h / 2 + 4, 3);
  drawBolt(ctx, w / 2 - 4, h / 2 - 4, 3);
}

function drawFan(ctx, game, body, r) {
  // Caged fan: ring, three blades that blur-spin under thrust, hub.
  ctx.fillStyle = '#90a4ae';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eceff1';
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
  ctx.fill();
  const spin = game.mode === 'test' && game.input.thrust ? game.time * 30 : body.spin * 2;
  ctx.fillStyle = '#4361ee';
  for (let i = 0; i < 3; i += 1) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(r * 0.45, 0, r * 0.42, r * 0.2, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = '#546e7a';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
    ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  ctx.fillStyle = '#37474f';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSeat(ctx, w, h) {
  // Courier seat: base plate, cushion, backrest and headrest.
  ctx.fillStyle = '#37474f';
  ctx.fillRect(-w / 2, h / 2 - 5, w, 5);
  ctx.fillStyle = '#ef476f';
  roundRect(ctx, -w / 2 + 2, 0, w - 4, 10, 4);
  ctx.fill();
  roundRect(ctx, -w / 2 + 2, -h / 2 + 6, 9, h - 8, 4);
  ctx.fill();
  roundRect(ctx, -w / 2 + 1, -h / 2, 11, 9, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-w / 2 + 5, 2, w - 10, 3);
  drawBolt(ctx, -w / 2 + 4, h / 2 - 2.5, 2.4);
  drawBolt(ctx, w / 2 - 4, h / 2 - 2.5, 2.4);
}

function drawBrake(ctx, body, r) {
  // Drilled brake disc with a red caliper.
  ctx.fillStyle = '#b0bec5';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#546e7a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#78909c';
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3 + body.spin;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ef476f';
  roundRect(ctx, r * 0.45, -r * 0.75, r * 0.55, r * 0.9, 3);
  ctx.fill();
  ctx.fillStyle = '#37474f';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function drawSuspension(ctx, body, def) {
  // Plates + coil drawn at the live compressed height.
  const p0 = body.particles[0];
  const p3 = body.particles[3];
  const height = Math.max(14, Math.hypot(p3.x - p0.x, p3.y - p0.y));
  const w = def.w;
  ctx.fillStyle = '#37474f';
  ctx.fillRect(-w / 2 - 3, -height / 2, w + 6, 6);
  ctx.fillRect(-w / 2 - 3, height / 2 - 6, w + 6, 6);
  ctx.strokeStyle = '#7c4dff';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, -height / 2 + 6);
  const coils = 5;
  for (let i = 1; i < coils; i += 1) {
    const t = i / coils;
    ctx.lineTo((i % 2 === 0 ? -1 : 1) * (w / 2 - 1), -height / 2 + 6 + (height - 12) * t);
  }
  ctx.lineTo(0, height / 2 - 6);
  ctx.stroke();
  drawBolt(ctx, 0, -height / 2 + 3, 3);
  drawBolt(ctx, 0, height / 2 - 3, 3);
}

function drawSteering(ctx, w, h) {
  // Steering wheel on a column.
  ctx.fillStyle = '#37474f';
  ctx.fillRect(-3, 2, 6, h / 2 - 2);
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -2, Math.min(w, h) * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (const a of [Math.PI / 2, Math.PI / 2 + 2.1, Math.PI / 2 - 2.1]) {
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(Math.cos(a) * Math.min(w, h) * 0.42, -2 + Math.sin(a) * Math.min(w, h) * 0.42);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffb703';
  ctx.beginPath();
  ctx.arc(0, -2, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawPiston(ctx, body) {
  // Cylinder + rod drawn at the live extended length (local X = axis).
  const [a, b] = body.particles;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const cyl = Math.min(len * 0.55, 30);
  ctx.fillStyle = '#546e7a';
  roundRect(ctx, -len / 2, -9, cyl, 18, 4);
  ctx.fill();
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(-len / 2 + cyl - 5, -9, 5, 18);
  ctx.fillStyle = '#eceff1';
  ctx.fillRect(-len / 2 + cyl, -4, len - cyl, 8);
  ctx.fillStyle = '#37474f';
  ctx.fillRect(len / 2 - 6, -8, 6, 16);
  ctx.fillRect(-len / 2, -8, 6, 16);
  drawBolt(ctx, -len / 2 + 3, 0, 3);
  drawBolt(ctx, len / 2 - 3, 0, 3);
}

function drawWood(ctx, w, h) {
  ctx.fillStyle = COLORS.wood;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(124,79,36,0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 4; i += 1) {
    const y = -h / 2 + (h / 4) * i;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 4, y);
    ctx.bezierCurveTo(-w / 6, y + 2, w / 6, y - 2, w / 2 - 4, y);
    ctx.stroke();
  }
  // Plank seams, a knot and a lit top edge so timber reads as timber.
  ctx.strokeStyle = 'rgba(93,64,55,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i += 1) {
    const x = -w / 2 + (w / 3) * i;
    ctx.beginPath();
    ctx.moveTo(x, -h / 2 + 2);
    ctx.lineTo(x, h / 2 - 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(93,64,55,0.65)';
  ctx.beginPath();
  ctx.ellipse(w * 0.18, 0, 4.5, 3, 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,235,200,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, -h / 2 + 2);
  ctx.lineTo(w / 2 - 2, -h / 2 + 2);
  ctx.stroke();
  // Dark end caps so planks read as cut timber, not plain boxes.
  ctx.fillStyle = 'rgba(93,64,55,0.45)';
  ctx.fillRect(-w / 2, -h / 2, 5, h);
  ctx.fillRect(w / 2 - 5, -h / 2, 5, h);
  ctx.fillStyle = '#5d4037';
  for (const [x, y] of [[-w / 2 + 7, -h / 2 + 7], [w / 2 - 7, -h / 2 + 7], [-w / 2 + 7, h / 2 - 7], [w / 2 - 7, h / 2 - 7]]) {
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSteel(ctx, w, h) {
  ctx.fillStyle = COLORS.steel;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = COLORS.steelDark;
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    const x = -w / 2 + (w / 5) * i;
    ctx.beginPath();
    ctx.moveTo(x, -h / 2 + 3);
    ctx.lineTo(x + 6, h / 2 - 3);
    ctx.stroke();
  }
  // Centre ridge + bright top edge: pressed-steel look.
  ctx.strokeStyle = 'rgba(55,71,79,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 4, 0);
  ctx.lineTo(w / 2 - 4, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, -h / 2 + 2);
  ctx.lineTo(w / 2 - 2, -h / 2 + 2);
  ctx.stroke();
  // Corner plates: dark L brackets bolted at each end.
  ctx.fillStyle = '#37474f';
  const pw = Math.min(16, w * 0.22);
  ctx.fillRect(-w / 2, -h / 2, pw, 6);
  ctx.fillRect(-w / 2, -h / 2, 6, h);
  ctx.fillRect(w / 2 - pw, -h / 2, pw, 6);
  ctx.fillRect(w / 2 - 6, -h / 2, 6, h);
  ctx.fillStyle = '#eceff1';
  for (const [x, y] of [[-w / 2 + 3, 0], [w / 2 - 3, 0]]) {
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#37474f';
  for (const [x, y] of [[-w / 2 + 8, 0], [0, 0], [w / 2 - 8, 0]]) {
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWheel(ctx, body, r) {
  body.spin += (body.spinVel || 0) * 0.016;
  body.spinVel *= 0.92;
  ctx.fillStyle = COLORS.rubber;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // Tire tread ticks rotating with the wheel.
  ctx.strokeStyle = 'rgba(236,239,241,0.5)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 10; i += 1) {
    const a = body.spin + (i * Math.PI) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
    ctx.lineTo(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97);
    ctx.stroke();
  }
  ctx.fillStyle = '#546e7a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#eceff1';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i += 1) {
    const a = body.spin + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
    ctx.stroke();
  }
  // Lug nuts around the hub, rotating with the wheel.
  ctx.fillStyle = '#263238';
  for (let i = 0; i < 5; i += 1) {
    const a = body.spin * 1.4 + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38, Math.max(2, r * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = body.kind === 'motorwheel' ? '#ffb703' : '#263238';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(-r * 0.07, -r * 0.07, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  if (body.kind === 'motorwheel') {
    ctx.fillStyle = '#263238';
    ctx.font = `bold ${Math.max(10, r * 0.5)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 0, 1);
  }
}

function drawBalloon(ctx, body, r) {
  if (body.popped) {
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath();
    ctx.ellipse(0, 6, r * 0.8, r * 0.35, 0.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = COLORS.balloon;
  ctx.beginPath();
  ctx.ellipse(0, -4, r * 0.85, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  // Panel stripes following the envelope curve.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  for (const fx of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(fx * r * 0.5, -4 - r * 0.95);
    ctx.quadraticCurveTo(fx * r * 1.15, -4, fx * r * 0.5, -4 + r * 0.95);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.45, r * 0.22, r * 0.38, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d6e63';
  ctx.fillRect(-7, r * 0.95, 14, 9);
}

function drawRocket(ctx, game, body, def) {
  const w = def.w;
  const h = def.h;
  ctx.fillStyle = '#eceff1';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = COLORS.rocket;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(0, -h / 2 - 14);
  ctx.lineTo(w / 2, -h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.rocket;
  ctx.fillRect(-w / 2 - 7, h / 2 - 14, 7, 14);
  ctx.fillRect(w / 2, h / 2 - 14, 7, 14);
  ctx.strokeStyle = '#90a4ae';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  // Porthole + hull stripe.
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath();
  ctx.arc(0, -h * 0.18, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#37474f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = COLORS.rocket;
  ctx.fillRect(-w / 2, h * 0.22, w, 5);
  if (game.mode === 'test' && game.input.thrust && body.fuel > 0) {
    const flick = 18 + Math.sin(game.time * 40) * 6;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-8, h / 2);
    ctx.lineTo(0, h / 2 + flick + 16);
    ctx.lineTo(8, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.moveTo(-4, h / 2);
    ctx.lineTo(0, h / 2 + flick);
    ctx.lineTo(4, h / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#37474f';
  ctx.fillRect(-w / 2, h / 2 - 8, w * clamp(body.fuel / 100, 0, 1), 4);
}

function drawPropeller(ctx, game, body, r) {
  ctx.fillStyle = '#8d6e63';
  ctx.fillRect(-6, -6, 12, 12);
  const spin = game.time * (game.input.thrust && game.mode === 'test' ? 26 : 3);
  ctx.save();
  ctx.rotate(spin);
  ctx.fillStyle = 'rgba(84,110,122,0.9)';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.7, 6, r * 0.7, 0, 0, Math.PI * 2);
  ctx.ellipse(0, r * 0.7, 6, r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffb703';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawWing(ctx, w, h) {
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath();
  ctx.moveTo(-w / 2, h / 2);
  ctx.quadraticCurveTo(0, -h * 1.4, w / 2, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4361ee';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Rib lines + lit leading edge.
  ctx.strokeStyle = 'rgba(67,97,238,0.55)';
  ctx.lineWidth = 1.5;
  for (const fx of [-0.3, 0, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(fx * w, h / 2 - 2);
    ctx.quadraticCurveTo(fx * w * 0.7, -h * 0.7, fx * w * 0.35, -h * 1.05);
    ctx.stroke();
  }
}

function drawCrate(ctx, w, h, intact) {
  ctx.fillStyle = COLORS.cargo;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  // Horizontal plank shading under the cross-brace.
  ctx.fillStyle = 'rgba(156,102,68,0.18)';
  ctx.fillRect(-w / 2, -h / 6, w, h / 3);
  ctx.strokeStyle = '#9c6644';
  ctx.lineWidth = 3;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, h / 2);
  ctx.moveTo(w / 2, -h / 2);
  ctx.lineTo(-w / 2, h / 2);
  ctx.stroke();
  // Securing straps with buckles, so the crate looks bolted to the rig.
  ctx.fillStyle = 'rgba(55,71,79,0.85)';
  ctx.fillRect(-w / 2 + 6, -h / 2, 5, h);
  ctx.fillRect(w / 2 - 11, -h / 2, 5, h);
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(-w / 2 + 5, -4, 7, 8);
  ctx.fillRect(w / 2 - 12, -4, 7, 8);
  ctx.fillStyle = '#7f5539';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CARGO', 0, 4);
  if (!intact) {
    ctx.strokeStyle = '#6d4c41';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-2, -4);
    ctx.lineTo(-8, 6);
    ctx.lineTo(2, 14);
    ctx.stroke();
  }
}

function drawTnt(ctx, r, exploded) {
  if (exploded) {
    ctx.fillStyle = '#616161';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = COLORS.tnt;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // Barrel bands.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, -r * 0.55);
  ctx.lineTo(r * 0.85, -r * 0.55);
  ctx.moveTo(-r * 0.85, r * 0.55);
  ctx.lineTo(r * 0.85, r * 0.55);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TNT', 0, 0);
}

function drawWeight(ctx, w, h) {
  ctx.fillStyle = '#37474f';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  // Cast ridges + carrying handle.
  ctx.strokeStyle = 'rgba(236,239,241,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -h / 2, 7, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#eceff1';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('10t', 0, 0);
}

function drawFloat(ctx, w, h) {
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  ctx.lineTo(w / 2 - 12, h / 2);
  ctx.lineTo(-w / 2 + 12, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-w / 2 + 8, -h / 2 + 3, w - 16, 4);
  // Hull stripes.
  ctx.fillStyle = '#4361ee';
  ctx.fillRect(-w / 2 + 12, 0, w - 24, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-w / 2 + 16, h / 2 - 6, w - 32, 3);
}

function drawPip(ctx, game) {
  // Pip the courier bot rides the cargo when testing, waits at START otherwise.
  // Expression follows the ride: pupils track motion, body leans with the
  // crate, mouth turns worried in a fast fall and grins on delivery.
  let x = game.level.start.x - 150;
  let y = game.terrain.heightAt(x) - 22;
  let lean = 0;
  let lookX = 0;
  let falling = false;
  if (game.mode === 'test' && (game.seatBody || game.crateBody)) {
    // A Driver Seat part is Pip's proper perch; without one he rides
    // the crate as before.
    const ride = game.seatBody || game.crateBody;
    const c = bodyCenter(ride);
    x = c.x;
    y = c.y - (game.seatBody ? 30 : 42);
    lean = clamp(bodyAngle(ride), -0.5, 0.5) * 0.7;
    const p = ride.particles[0];
    lookX = clamp((p.x - p.px) * 0.35, -2.2, 2.2);
    falling = p.y - p.py > 7;
  }
  const happy = game.mode === 'result';
  const blink = game.time % 3.1 < 0.12 && !happy;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  // Courier cushion under Pip when riding the crate (a real Driver
  // Seat part draws its own seat instead).
  if (game.mode === 'test' && game.crateBody && !game.seatBody) {
    ctx.fillStyle = '#ef476f';
    roundRect(ctx, -15, 12, 30, 8, 4);
    ctx.fill();
    roundRect(ctx, -17, -8, 7, 24, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-15, 17, 30, 3);
  }
  // Little feet + scarf tail for character.
  ctx.fillStyle = '#2b3a8f';
  ctx.fillRect(-11, 13, 8, 6);
  ctx.fillRect(4, 13, 8, 6);
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(-15, 6);
  ctx.lineTo(-24 - Math.sin(game.time * 6) * 2, 12);
  ctx.lineTo(-14, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4361ee';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-6, -8, 7, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  if (blink) {
    ctx.strokeStyle = '#22303c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(-1, -3);
    ctx.moveTo(2, -3);
    ctx.lineTo(12, -3);
    ctx.stroke();
  } else if (happy) {
    ctx.fillStyle = '#ffb703';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ ★', 0, 1);
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-6, -3, 5, 0, Math.PI * 2);
    ctx.arc(7, -3, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22303c';
    ctx.beginPath();
    ctx.arc(-6 + lookX, -3 + (falling ? 1.4 : 0), 2.4, 0, Math.PI * 2);
    ctx.arc(7 + lookX, -3 + (falling ? 1.4 : 0), 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#22303c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (falling && !happy) {
    ctx.arc(0, 8, 3.4, 0, Math.PI * 2);
  } else {
    ctx.arc(0, 3, 7, 0.2, Math.PI - 0.2);
  }
  ctx.stroke();
  // Courier cap with brim.
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(-14, -24, 28, 8);
  ctx.fillRect(8, -19, 13, 4);
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const a = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    if (p.kind === 'dust' || p.kind === 'smoke') {
      ctx.globalAlpha = a * 0.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'splash') {
      ctx.globalAlpha = a * 0.85;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'splinter') {
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillRect(-p.size, -1.2, p.size * 2, 2.4);
      ctx.restore();
    } else if (p.kind === 'confetti') {
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.x * 0.05 + p.life * 6);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.globalAlpha = a;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;
}

function drawWords(ctx, game) {
  ctx.textAlign = 'center';
  for (const w of game.words) {
    ctx.globalAlpha = clamp(w.life, 0, 1);
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#22303c';
    ctx.strokeText(w.text, w.x, w.y);
    ctx.fillStyle = w.color;
    ctx.fillText(w.text, w.x, w.y);
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, game, mouse) {
  // Faint build grid is always on in build mode so the editor reads clearly
  // in screenshots; the placement ghost follows the mouse when it is inside.
  ctx.strokeStyle = 'rgba(34,48,60,0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 3600; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 120);
    ctx.lineTo(x, 700);
    ctx.stroke();
  }
  for (let y = 140; y <= 700; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(3600, y);
    ctx.stroke();
  }
  if (!mouse || !mouse.inside) return;
  const wx = mouse.wx;
  const wy = mouse.wy;
  const def = partDef(game.editor.selectedKind);
  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(game.editor.angle);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#fff';
  const w = def.w || def.r * 2;
  const h = def.h || def.r * 2;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
  ctx.fillStyle = '#22303c';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${def.name} · ${def.cost} bolts`, wx, wy - (h / 2 + 12));
}

function drawHud(ctx, game) {
  ctx.fillStyle = 'rgba(255,247,230,0.95)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCRAPBOUND: WILD DELIVERY', 200, 30);
  ctx.font = '600 15px system-ui, sans-serif';
  const spent = game.budgetSpent();
  const budgetText = game.level.id === 'free' ? `Spent ${spent} bolts (unlimited)` : `Budget ${spent} / ${game.level.budget} bolts · par ${game.level.par}`;
  const levelLine = `${game.level.name} · ${budgetText}`;
  const overBudget = game.level.id !== 'free' && spent > game.level.budget;
  ctx.fillStyle = overBudget ? '#c0392b' : COLORS.ink;
  ctx.fillText(levelLine, 200, 52);
  ctx.fillStyle = COLORS.ink;
  const levelLineW = ctx.measureText(levelLine).width;
  const stars = game.mode === 'result' ? game.resultStars : game.progress[game.level.id] || 0;
  ctx.textAlign = 'right';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}  ${game.mode.toUpperCase()}${game.slowmo ? ' · SLOW' : ''}`, 1016, 30);
  if (game.messageT > 0) {
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#5d4037';
    // Never let the message run into the level line on the left: shrink it
    // with an ellipsis until it fits the space actually available.
    const avail = Math.max(120, 1016 - (200 + levelLineW + 18));
    let text = game.message;
    if (ctx.measureText(text).width > avail) {
      while (text.length > 4 && ctx.measureText(`${text}…`).width > avail) text = text.slice(0, -1);
      text = `${text.trimEnd()}…`;
    }
    ctx.fillText(text, 1016, 52);
  }
  for (const b of topButtons(game)) drawButton(ctx, b, b.id === 'test' ? '#06d6a0' : '#4361ee');
}

function drawButton(ctx, b, color) {
  ctx.fillStyle = color;
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawPalette(ctx, game) {
  ctx.fillStyle = 'rgba(255,247,230,0.96)';
  roundRect(ctx, 6, 70, PALETTE_W + 12, paletteRows() * PALETTE_ROW + 102, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(game.mode === 'build' ? 'PARTS — click, then place' : 'PARTS (build to edit)', 14, 84);
  PARTS.forEach((def, i) => {
    const r = paletteRect(i);
    const active = game.editor.selectedKind === def.id && game.mode === 'build';
    ctx.fillStyle = active ? '#ffd166' : '#fff';
    roundRect(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fill();
    ctx.strokeStyle = active ? '#9c6644' : '#cfd8dc';
    ctx.stroke();
    // Hotkey badge so the shortcut reads at a glance on small screens.
    ctx.fillStyle = active ? '#9c6644' : '#4361ee';
    roundRect(ctx, r.x + 4, r.y + 7, 17, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.key, r.x + 12.5, r.y + 20);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.ink;
    ctx.font = '700 12px system-ui, sans-serif';
    let label = def.name;
    while (label.length > 4 && ctx.measureText(label).width > r.w - 27) label = label.slice(0, -1);
    ctx.fillText(label, r.x + 25, r.y + 14);
    ctx.font = '600 11px system-ui, sans-serif';
    const remaining = game.level.budget - game.budgetSpent();
    ctx.fillStyle = def.cost > remaining ? '#c0392b' : '#6d4c41';
    ctx.fillText(`${def.cost} bolts`, r.x + 25, r.y + 28);
  });
  const ly = PALETTE_Y + paletteRows() * PALETTE_ROW + 8;
  const sel = PARTS.find((p) => p.id === game.editor.selectedKind);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 12px system-ui, sans-serif';
  if (sel) ctx.fillText(`${sel.name}: ${sel.blurb}`, 14, ly + 12);
  ctx.fillText(`Link: ${game.editor.linkType.toUpperCase()} (click 2 parts)`, 14, ly + 28);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('R rotate · Z undo · Space TEST', 14, ly + 44);
  ctx.fillText('Right-click erases · drag moves', 14, ly + 60);
}

function drawDriveButtons(ctx, game) {
  for (const b of driveButtons()) {
    const active =
      (b.id === 'left' && game.input.left) || (b.id === 'right' && game.input.right) || (b.id === 'thrust' && game.input.thrust) || (b.id === 'brake' && game.input.brake);
    drawButton(ctx, b, active ? '#ef476f' : '#4361ee');
  }
  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DRIVE', 1121, 714);
}

function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(34,48,60,0.55)';
  ctx.fillRect(0, 64, VIEW_W, VIEW_H - 64);
  ctx.fillStyle = COLORS.paper;
  roundRect(ctx, 340, 150, 600, 400, 20);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('SCRAPBOUND', 640, 220);
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillStyle = '#e76f51';
  ctx.fillText('WILD DELIVERY', 640, 254);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText('Build a wild machine. Deliver the crate. Crash gloriously.', 640, 288);
  ctx.fillText('Click PLAY, or press Enter. L opens levels, F is Free Build.', 640, 314);
  drawButton(ctx, { id: 'play', label: '▶ PLAY', x: 520, y: 340, w: 240, h: 54 }, '#06d6a0');
  drawButton(ctx, { id: 'free', label: 'FREE BUILD', x: 520, y: 404, w: 240, h: 48 }, '#4361ee');
  drawButton(ctx, { id: 'trophies', label: '🏆 TROPHIES', x: 520, y: 460, w: 240, h: 40 }, '#f4a259');
  const totalStars = LEVELS.reduce((a, l) => a + (game.progress[l.id] || 0), 0);
  // drawButton leaves fillStyle white for its label; reset to ink so this
  // line stays readable on the paper panel.
  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`Stars: ${totalStars} / ${(LEVELS.length - 1) * 3} · Titles: ${game.stats.unlocked.length} / ${ACHIEVEMENTS.length}`, 640, 532);
}

export function levelButtonRect(i) {
  const perCol = Math.ceil(LEVELS.length / 2);
  const col = Math.floor(i / perCol);
  const row = i % perCol;
  return { x: 310 + col * 340, y: 196 + row * 46, w: 320, h: 40 };
}

function drawLevels(ctx, game) {
  ctx.fillStyle = 'rgba(34,48,60,0.55)';
  ctx.fillRect(0, 64, VIEW_W, VIEW_H - 64);
  ctx.fillStyle = COLORS.paper;
  roundRect(ctx, 290, 120, 700, 480, 20);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillText('CHOOSE A DELIVERY', 640, 168);
  LEVELS.forEach((level, i) => {
    const r = levelButtonRect(i);
    const locked = !game.unlocked(i);
    ctx.fillStyle = i === game.levelIdx ? '#ffd166' : '#fff';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#cfd8dc';
    ctx.stroke();
    ctx.fillStyle = locked ? '#90a4ae' : COLORS.ink;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const stars = game.progress[level.id] || 0;
    ctx.fillText(`${level.name} ${locked ? '🔒' : ''}`, r.x + 14, r.y + 26);
    ctx.textAlign = 'right';
    ctx.fillText(level.id === 'free' ? 'unlimited' : `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, r.x + r.w - 14, r.y + 26);
  });
  ctx.textAlign = 'center';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Click a delivery. Esc returns.', 640, 578);
}

function drawAchievements(ctx, game) {
  ctx.fillStyle = 'rgba(34,48,60,0.55)';
  ctx.fillRect(0, 64, VIEW_W, VIEW_H - 64);
  ctx.fillStyle = COLORS.paper;
  roundRect(ctx, 220, 96, 840, 540, 20);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('🏆 TROPHIES & STATS', 640, 146);
  const s = game.stats;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`Titles earned: ${s.unlocked.length} / ${ACHIEVEMENTS.length} · Stars: ${game.totalStars()} / 45`, 640, 174);
  ACHIEVEMENTS.forEach((ach, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 250 + col * 400;
    const y = 192 + row * 84;
    const got = s.unlocked.includes(ach.id);
    ctx.fillStyle = got ? '#ffe9a8' : '#eef1f3';
    roundRect(ctx, x, y, 380, 72, 12);
    ctx.fill();
    ctx.strokeStyle = got ? '#e0a100' : '#cfd8dc';
    ctx.lineWidth = got ? 2.5 : 1.5;
    ctx.stroke();
    ctx.font = '30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(got ? ach.icon : '🔒', x + 38, y + 47);
    ctx.textAlign = 'left';
    ctx.fillStyle = got ? COLORS.ink : '#7d8b94';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(ach.name, x + 72, y + 30);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(ach.desc, x + 72, y + 52);
  });
  const fails = Math.max(0, s.runs - s.deliveries);
  const rate = s.runs > 0 ? Math.round((s.deliveries / s.runs) * 100) : 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`Deliveries ${s.deliveries} · Perfect ${s.perfect} · Test runs ${s.runs} · Missed ${fails} · Success ${rate}%`, 640, 556);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`Parts placed ${s.partsPlaced} · Part kinds used ${s.kindsUsed.length} / ${PARTS.length} · Heaviest rig ${s.heaviest}`, 640, 582);
  const next = ACHIEVEMENTS.find((a) => !s.unlocked.includes(a.id));
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#b7791f';
  ctx.fillText(next ? `Next title: ${next.icon} ${next.name} — ${next.desc}` : 'Every title earned. Legendary!', 640, 610);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Esc returns to the menu.', 640, 632);
}

function drawAchievementBanner(ctx, game) {
  const ach = game.banner;
  const t = game.bannerT;
  // Slide in over 0.3s, hold, slide out in the last 0.3s.
  const slide = t > 2.9 ? (3.2 - t) / 0.3 : t < 0.3 ? t / 0.3 : 1;
  const y = -84 + slide * 96;
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, 390, y, 500, 72, 16);
  ctx.fill();
  ctx.strokeStyle = '#b7791f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '30px system-ui, sans-serif';
  ctx.fillText(ach.icon, 440, y + 47);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7a5200';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('ACHIEVEMENT UNLOCKED', 472, y + 26);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText(ach.name, 472, y + 54);
}

function drawHelp(ctx, game) {
  ctx.fillStyle = 'rgba(34,48,60,0.6)';
  ctx.fillRect(0, 64, VIEW_W, VIEW_H - 64);
  ctx.fillStyle = COLORS.paper;
  roundRect(ctx, 300, 110, 680, 500, 20);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'left';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText('HOW TO DELIVER', 340, 156);
  ctx.font = '600 15px system-ui, sans-serif';
  const lines = [
    'BUILD: click a part, click the yard to place it. Nearby parts weld together.',
    'Rotate with R/Q. Right-click erases. Drag moves. Shift+drag selects many.',
    'Press TEST (or Space) to run physics. A/D drive, W thrusts, S brakes.',
    'Deliver the CARGO crate to the green flag and stop inside the ring.',
    'Stars: 1 delivered · 2 under par bolts · 3 crate undamaged.',
    'Balloon lifts, rocket thrusts along its nose, wing glides at speed.',
    'TNT explodes on hard landings. Springs bounce. Ropes only pull.',
    'Save blueprints with S, load with O. L slow motion, P pause, M mute.',
    'Engine powers wheels · Fan pushes air · Seat carries Pip · Brake locks wheels.',
    'Suspension soaks bumps · Steering tilts in air · Piston extends with W.',
    'Every level has several solutions — if it crashes, rebuild it wilder.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 340, 196 + i * 34));
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('Esc or H closes help.', 340, 578);
}

function drawResult(ctx, game) {
  ctx.fillStyle = 'rgba(34,48,60,0.45)';
  ctx.fillRect(0, 64, VIEW_W, VIEW_H - 64);
  ctx.fillStyle = COLORS.paper;
  roundRect(ctx, 390, 190, 500, 320, 20);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('DELIVERED!', 640, 250);
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillStyle = '#ffb703';
  ctx.fillText(`${'★'.repeat(game.resultStars)}${'☆'.repeat(3 - game.resultStars)}`, 640, 314);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`Spent ${game.budgetSpent()} bolts · par ${game.level.par} · cargo ${game.cargoIntact ? 'intact' : 'dented'}`, 640, 350);
  ctx.fillText(`Time ${game.time.toFixed(1)}s · ${game.blueprint.parts.length} parts`, 640, 376);
  drawButton(ctx, { id: 'next', label: 'NEXT ▶', x: 500, y: 402, w: 130, h: 48 }, '#06d6a0');
  drawButton(ctx, { id: 'retry', label: 'REBUILD', x: 650, y: 402, w: 130, h: 48 }, '#4361ee');
}

function drawCenterNote(ctx, text) {
  ctx.fillStyle = 'rgba(34,48,60,0.7)';
  roundRect(ctx, 480, 320, 320, 54, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 640, 355);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export { LINK_TOOLS };
