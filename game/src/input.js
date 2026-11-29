// Mouse, keyboard and touch input for builder and test driving.
// Canvas buttons are hit-tested here so the whole game works with mouse
// alone; keyboard shortcuts are accelerators, never requirements.
import { VIEW_W, VIEW_H, clamp } from './config.js';
import { PARTS } from './parts.js';
import { LEVELS } from './terrain.js';
import { paletteRect, levelButtonRect, topButtons, driveButtons, PALETTE_X, PALETTE_W } from './render.js';

export class Input {
  constructor(canvas, game, sound) {
    this.canvas = canvas;
    this.game = game;
    this.sound = sound;
    this.mouse = { x: 0, y: 0, wx: 0, wy: 0, inside: false, down: false };
    this.drag = null;
    this.selectBox = null;
    this.bind();
  }

  toView(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  toWorld(v) {
    const g = this.game;
    return { x: v.x / g.camera.zoom + g.camera.x, y: v.y / g.camera.zoom + g.camera.y };
  }

  hit(rect, x, y) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  bind() {
    const c = this.canvas;
    c.addEventListener('pointermove', (e) => {
      const v = this.toView(e);
      const w = this.toWorld(v);
      this.mouse.x = v.x;
      this.mouse.y = v.y;
      this.mouse.wx = w.x;
      this.mouse.wy = w.y;
      this.mouse.inside = true;
      if (this.drag && this.game.mode === 'build') {
        const dx = w.x - this.drag.lx;
        const dy = w.y - this.drag.ly;
        this.drag.lx = w.x;
        this.drag.ly = w.y;
        this.drag.moved = true;
        this.game.editor.moveSelection(this.game.blueprint, dx, dy);
        this.game.buildWorld(true);
      }
      if (this.selectBox) {
        this.selectBox.x2 = w.x;
        this.selectBox.y2 = w.y;
      }
    });
    c.addEventListener('pointerleave', () => {
      this.mouse.inside = false;
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      this.sound.ensure();
      const v = this.toView(e);
      const w = this.toWorld(v);
      this.mouse.down = true;
      if (this.handleButtons(v.x, v.y, true)) return;
      if (this.game.mode === 'build') this.buildDown(e, v, w);
    });
    c.addEventListener('pointerup', (e) => {
      this.mouse.down = false;
      this.handleButtons(this.mouse.x, this.mouse.y, false);
      if (this.selectBox) {
        const g = this.game;
        const x1 = Math.min(this.selectBox.x1, this.selectBox.x2);
        const x2 = Math.max(this.selectBox.x1, this.selectBox.x2);
        const y1 = Math.min(this.selectBox.y1, this.selectBox.y2);
        const y2 = Math.max(this.selectBox.y1, this.selectBox.y2);
        g.editor.selection.clear();
        g.blueprint.parts.forEach((p, i) => {
          if (p.x >= x1 && p.x <= x2 && p.y >= y1 && p.y <= y2) g.editor.selection.add(i);
        });
        this.selectBox = null;
      }
      this.drag = null;
      void e;
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const g = this.game;
      g.camera.zoom = clamp(g.camera.zoom + (e.deltaY < 0 ? 0.08 : -0.08), 0.55, 1.6);
    }, { passive: false });
    window.addEventListener('keydown', (e) => this.key(e, true));
    window.addEventListener('keyup', (e) => this.key(e, false));
  }

  handleButtons(x, y, down) {
    const g = this.game;
    if (down) {
      for (const b of topButtons(g)) {
        if (!this.hit(b, x, y)) continue;
        this.sound.play('click');
        if (b.id === 'test') {
          if (g.mode === 'test') g.backToBuild();
          else if (g.mode === 'build') g.startTest();
        } else if (b.id === 'levels') g.mode = 'levels';
        else if (b.id === 'menu') g.mode = 'menu';
        else if (b.id === 'help') g.mode = g.mode === 'help' ? 'build' : 'help';
        return true;
      }
      if (g.mode === 'menu') {
        if (this.hit({ x: 520, y: 340, w: 240, h: 54 }, x, y)) {
          g.mode = 'build';
          this.sound.play('click');
          return true;
        }
        if (this.hit({ x: 520, y: 404, w: 240, h: 48 }, x, y)) {
          g.loadLevel(LEVELS.length - 1);
          this.sound.play('click');
          return true;
        }
        if (this.hit({ x: 520, y: 460, w: 240, h: 40 }, x, y)) {
          g.mode = 'achievements';
          this.sound.play('click');
          return true;
        }
      }
      if (g.mode === 'achievements') {
        g.mode = 'menu';
        this.sound.play('click');
        return true;
      }
      if (g.mode === 'levels') {
        for (let i = 0; i < LEVELS.length; i += 1) {
          if (this.hit(levelButtonRect(i), x, y) && g.unlocked(i)) {
            g.loadLevel(i);
            this.sound.play('click');
            return true;
          }
        }
      }
      if (g.mode === 'result') {
        if (this.hit({ x: 500, y: 402, w: 130, h: 48 }, x, y)) {
          const next = Math.min(g.levelIdx + 1, LEVELS.length - 2);
          g.loadLevel(next);
          return true;
        }
        if (this.hit({ x: 650, y: 402, w: 130, h: 48 }, x, y)) {
          g.backToBuild();
          return true;
        }
      }
      if (g.mode === 'build' || g.mode === 'test') {
        for (let i = 0; i < PARTS.length; i += 1) {
          if (this.hit(paletteRect(i), x, y)) {
            g.editor.selectedKind = PARTS[i].id;
            if (g.mode === 'test') g.backToBuild();
            this.sound.play('click');
            return true;
          }
        }
      }
      if (g.mode === 'test') {
        for (const b of driveButtons()) {
          if (this.hit(b, x, y)) {
            if (b.id === 'left') g.input.left = true;
            if (b.id === 'right') g.input.right = true;
            if (b.id === 'thrust') g.input.thrust = true;
            if (b.id === 'brake') g.input.brake = true;
            return true;
          }
        }
      }
      return false;
    }
    // Pointer up clears on-screen driving.
    g.input.left = false;
    g.input.right = false;
    g.input.thrust = false;
    g.input.brake = false;
    return false;
  }

  buildDown(e, v, w) {
    const g = this.game;
    const ed = g.editor;
    if (v.x < PALETTE_X + PALETTE_W + 14 && v.y > 64) return;
    if (e.button === 2) {
      const idx = ed.partAt(g.blueprint, w.x, w.y);
      if (idx >= 0) {
        ed.pushUndo(g.blueprint);
        ed.removeAt(g.blueprint, idx);
        g.buildWorld(true);
        this.sound.play('click');
      }
      return;
    }
    const hitIdx = ed.partAt(g.blueprint, w.x, w.y);
    if (e.shiftKey) {
      this.selectBox = { x1: w.x, y1: w.y, x2: w.x, y2: w.y };
      return;
    }
    if (hitIdx >= 0 && ed.tool === 'place' && e.altKey) {
      // Alt+click links two parts with the chosen link type.
      if (ed.linkFrom === null) {
        ed.linkFrom = hitIdx;
        g.say('Link start picked — Alt+click a second part.');
      } else {
        ed.pushUndo(g.blueprint);
        ed.addLink(g.blueprint, ed.linkFrom, hitIdx, ed.linkType);
        ed.linkFrom = null;
        g.buildWorld(true);
        this.sound.play('place');
      }
      return;
    }
    if (hitIdx >= 0) {
      if (!ed.selection.has(hitIdx)) {
        ed.selection.clear();
        ed.selection.add(hitIdx);
      }
      ed.pushUndo(g.blueprint);
      this.drag = { lx: w.x, ly: w.y, moved: false };
      return;
    }
    const def = PARTS.find((p) => p.id === ed.selectedKind);
    if (def && g.budgetSpent() + def.cost > g.level.budget) {
      g.say(`Over budget! ${def.name} costs ${def.cost} — only ${g.level.budget - g.budgetSpent()} bolts left. Remove a part first.`);
      this.sound.play('click');
      return;
    }
    ed.pushUndo(g.blueprint);
    const idx = ed.place(g.blueprint, ed.selectedKind, w.x, w.y, ed.angle, g.level.budget);
    if (idx < 0) {
      g.say('Over budget! Remove a part first.');
      this.sound.play('click');
      return;
    }
    ed.selection.clear();
    ed.selection.add(idx);
    g.notePlacement(ed.selectedKind);
    g.buildWorld(true);
    this.sound.play('place');
  }

  key(e, down) {
    const g = this.game;
    const k = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
    if (!down) {
      if (k === 'a' || k === 'A' || k === 'ArrowLeft') g.input.left = false;
      if (k === 'd' || k === 'D' || k === 'ArrowRight') g.input.right = false;
      if (k === 'w' || k === 'W' || k === 'ArrowUp') g.input.thrust = false;
      if (k === 's' || k === 'S' || k === 'ArrowDown') g.input.brake = false;
      return;
    }
    if (k === 'a' || k === 'A' || k === 'ArrowLeft') g.input.left = true;
    if (k === 'd' || k === 'D' || k === 'ArrowRight') g.input.right = true;
    if (k === 'w' || k === 'W' || k === 'ArrowUp') g.input.thrust = true;
    if (k === 's' || k === 'S' || k === 'ArrowDown') g.input.brake = true;
    if (k === ' ') {
      if (g.mode === 'build') g.startTest();
      else if (g.mode === 'test') g.backToBuild();
      else if (g.mode === 'menu') g.mode = 'build';
    }
    if (k === 'Enter' && g.mode === 'menu') g.mode = 'build';
    if ((k === 't' || k === 'T') && g.mode === 'menu') g.mode = 'achievements';
    if (k === 'Escape') g.mode = g.mode === 'menu' ? 'build' : 'menu';
    if (k === 'h' || k === 'H') g.mode = g.mode === 'help' ? 'build' : 'help';
    if (k === 'l' || k === 'L') g.slowmo = !g.slowmo;
    if (k === 'p' || k === 'P') g.paused = !g.paused;
    if (k === 'm' || k === 'M') this.sound.setMuted(!this.sound.muted);
    if (k === 'n' || k === 'N') g.loadLevel(Math.min(g.levelIdx + 1, LEVELS.length - 1));
    if (k === 'f' || k === 'F') g.loadLevel(LEVELS.length - 1);
    if (g.mode === 'build') {
      const def = PARTS.find((p) => p.key.toLowerCase() === k.toLowerCase());
      if (def) g.editor.selectedKind = def.id;
      if (k === 'r' || k === 'R') g.editor.angle += Math.PI / 12;
      if (k === 'q' || k === 'Q') g.editor.angle -= Math.PI / 12;
      if (k === 'z' || k === 'Z') {
        const prev = g.editor.undo(g.blueprint);
        if (prev) {
          g.blueprint = prev;
          g.buildWorld(true);
        }
      }
      if (k === 'y' || k === 'Y') {
        const next = g.editor.redo(g.blueprint);
        if (next) {
          g.blueprint = next;
          g.buildWorld(true);
        }
      }
      if (k === 'c' || k === 'C') {
        g.editor.pushUndo(g.blueprint);
        g.blueprint = { parts: [], links: [] };
        g.buildWorld(true);
      }
      if ((k === 'Delete' || k === 'Backspace') && g.editor.selection.size) {
        g.editor.pushUndo(g.blueprint);
        const sorted = [...g.editor.selection].sort((a, b) => b - a);
        for (const idx of sorted) g.editor.removeAt(g.blueprint, idx);
        g.editor.selection.clear();
        g.buildWorld(true);
      }
      if (k === 'v' || k === 'V') {
        const types = ['weld', 'hinge', 'rope', 'spring'];
        const at = types.indexOf(g.editor.linkType);
        g.editor.linkType = types[(at + 1) % types.length];
        g.say(`Link type: ${g.editor.linkType}. Alt+click two parts to link.`);
      }
      if (k === 's' && e.ctrlKey) {
        e.preventDefault();
        g.saveBlueprint('slot1');
        g.say('Blueprint saved to slot 1.');
      }
      if (k === 'o' || k === 'O') {
        if (g.loadBlueprint('slot1')) g.say('Blueprint loaded from slot 1.');
      }
    }
    void VIEW_H;
  }
}
