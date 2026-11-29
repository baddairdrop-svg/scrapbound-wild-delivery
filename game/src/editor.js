// Builder blueprint editing: placements, links, selection, undo/redo.
// The blueprint is plain data ({kind,x,y,angle} plus links by index), so it
// can be saved, loaded and rebuilt into physics without keeping live bodies.
import { GRID, SNAP_DIST, clamp } from './config.js';
import { partDef } from './parts.js';

export class Editor {
  constructor() {
    this.selectedKind = 'plank';
    this.tool = 'place';
    this.linkType = 'weld';
    this.angle = 0;
    this.gridSnap = true;
    this.selection = new Set();
    this.undoStack = [];
    this.redoStack = [];
    this.linkFrom = null;
  }

  snap(v) {
    return this.gridSnap ? Math.round(v / GRID) * GRID : v;
  }

  budgetOf(blueprint) {
    let total = 0;
    for (const item of blueprint.parts) total += partDef(item.kind).cost;
    return total;
  }

  pushUndo(blueprint) {
    this.undoStack.push(JSON.stringify(blueprint));
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  undo(blueprint) {
    if (!this.undoStack.length) return null;
    this.redoStack.push(JSON.stringify(blueprint));
    return JSON.parse(this.undoStack.pop());
  }

  redo(blueprint) {
    if (!this.redoStack.length) return null;
    this.undoStack.push(JSON.stringify(blueprint));
    return JSON.parse(this.redoStack.pop());
  }

  place(blueprint, kind, x, y, angle, budget) {
    // Hard budget cap: a part that would push the rig over the level
    // budget is refused (returns -1). Free Build passes its huge
    // budget, so it stays effectively unlimited.
    if (budget != null && this.budgetOf(blueprint) + partDef(kind).cost > budget) return -1;
    const item = { kind, x: this.snap(x), y: this.snap(y), angle: angle || 0 };
    blueprint.parts.push(item);
    const idx = blueprint.parts.length - 1;
    this.autoLink(blueprint, idx);
    return idx;
  }

  autoLink(blueprint, idx) {
    const a = blueprint.parts[idx];
    for (let i = 0; i < blueprint.parts.length; i += 1) {
      if (i === idx) continue;
      const b = blueprint.parts[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < SNAP_DIST + 40 && !this.hasLink(blueprint, idx, i)) {
        blueprint.links.push({ a: idx, b: i, type: 'weld' });
      }
    }
  }

  hasLink(blueprint, a, b) {
    return blueprint.links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
  }

  addLink(blueprint, a, b, type) {
    if (a === b || this.hasLink(blueprint, a, b)) return false;
    blueprint.links.push({ a, b, type });
    return true;
  }

  removeAt(blueprint, idx) {
    blueprint.parts.splice(idx, 1);
    blueprint.links = blueprint.links
      .filter((l) => l.a !== idx && l.b !== idx)
      .map((l) => ({ a: l.a > idx ? l.a - 1 : l.a, b: l.b > idx ? l.b - 1 : l.b, type: l.type }));
    this.selection.delete(idx);
  }

  duplicate(blueprint, idx, budget) {
    const src = blueprint.parts[idx];
    if (!src) return -1;
    if (budget != null && this.budgetOf(blueprint) + partDef(src.kind).cost > budget) return -1;
    blueprint.parts.push({ kind: src.kind, x: src.x + GRID, y: src.y - GRID, angle: src.angle });
    const nIdx = blueprint.parts.length - 1;
    this.autoLink(blueprint, nIdx);
    return nIdx;
  }

  partAt(blueprint, x, y) {
    let best = -1;
    let bestD = 60;
    blueprint.parts.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  moveSelection(blueprint, dx, dy) {
    for (const idx of this.selection) {
      const p = blueprint.parts[idx];
      if (!p) continue;
      p.x = clamp(p.x + dx, 40, 3560);
      p.y = clamp(p.y + dy, 40, 900);
    }
  }
}

export function starterBlueprint(levelId) {
  if (levelId === 'free') {
    return {
      parts: [
        { kind: 'plank', x: 420, y: 500, angle: 0 },
        { kind: 'motorwheel', x: 380, y: 536, angle: 0 },
        { kind: 'wheel', x: 462, y: 534, angle: 0 },
        { kind: 'crate', x: 420, y: 462, angle: 0 },
      ],
      links: [
        { a: 0, b: 1, type: 'weld' },
        { a: 0, b: 2, type: 'weld' },
        { a: 0, b: 3, type: 'weld' },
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
