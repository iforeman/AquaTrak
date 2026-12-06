export type ItemType = "rock" | "wood" | "plant";

export interface ScapePlant {
  category?: string;
  maxHeightCm?: number | null;
}

export interface HardscapeKind {
  kind: string;
  label: string;
  w: number;
  d: number;
  h: number;
}

export const ROCK_KINDS: HardscapeKind[] = [
  { kind: "seiryu", label: "Seiryu stone", w: 15, d: 10, h: 12 },
  { kind: "dragon", label: "Dragon stone", w: 14, d: 10, h: 10 },
  { kind: "lava", label: "Lava rock", w: 10, d: 8, h: 8 },
  { kind: "pebble", label: "River pebble", w: 6, d: 5, h: 4 },
  { kind: "slate", label: "Slate", w: 20, d: 12, h: 3 },
];
export const WOOD_KINDS: HardscapeKind[] = [
  { kind: "spider", label: "Spider wood", w: 30, d: 15, h: 25 },
  { kind: "manzanita", label: "Manzanita", w: 35, d: 15, h: 30 },
  { kind: "driftwood", label: "Driftwood", w: 40, d: 15, h: 15 },
  { kind: "mopani", label: "Mopani", w: 20, d: 12, h: 15 },
  { kind: "root", label: "Root wood", w: 30, d: 20, h: 20 },
];
const KIND_SIZE = new Map([...ROCK_KINDS, ...WOOD_KINDS].map((k) => [k.kind, k]));

export interface ScapeItem {
  id: string;
  t: ItemType;
  kind?: string;
  name?: string;
  x: number; // cm from the left wall
  layer: 0 | 1 | 2; // back / mid / front
  s: number; // scale factor, 1 = natural size
  flip: boolean; // mirrored left<->right
  category?: string; // plant items only
  maxHeightCm?: number | null; // plant items only
}

export interface ScapeState {
  items: ScapeItem[];
  undo: ScapeItem[][];
  redo: ScapeItem[][];
  live?: string;
}

export const UNDO_CAP = 80;

export const initialState: ScapeState = { items: [], undo: [], redo: [] };

export type ScapeAction =
  | { type: "load"; items: ScapeItem[] }
  | { type: "add"; item: ScapeItem }
  | { type: "move"; id: string; x: number }
  | { type: "scale"; id: string; s: number }
  | { type: "layer"; id: string; layer: 0 | 1 | 2 }
  | { type: "flip"; id: string }
  | { type: "duplicate"; id: string }
  | { type: "remove"; id: string }
  | { type: "settle" }
  | { type: "undo" }
  | { type: "redo" };

export function spreadCm(plant: ScapePlant): number {
  const h = Number(plant.maxHeightCm) || 0;
  switch (plant.category) {
    case "Stem":
      return 12;
    case "Rosette":
    case "Bulb":
      return 0.7 * h;
    case "Fern":
    case "Rhizome":
      return 0.6 * h;
    default:
      return 10;
  }
}

export function footprintCm2(item: ScapeItem): number {
  const s2 = (Number(item.s) || 0) ** 2;
  if (item.t === "plant") {
    if (item.category === "Floating") return 0;
    const spread = spreadCm(item);
    return ((Math.PI * spread * spread) / 4) * s2;
  }
  const size = item.kind ? KIND_SIZE.get(item.kind) : undefined;
  if (!size) return 0;
  return size.w * size.d * (item.t === "rock" ? 0.55 : 0.12) * s2;
}

export function floorUse(items: ScapeItem[], tank: { w: number; d: number }): number {
  const floor = (Number(tank.w) || 0) * (Number(tank.d) || 0);
  if (floor <= 0) return 0;
  const used = items.reduce((sum, item) => sum + footprintCm2(item), 0);
  return Math.min(1, Math.max(0, used / floor));
}

export function fitIssue(plant: ScapePlant, tank: { h: number; d: number }): string | null {
  const tall =
    plant.category !== "Stem" &&
    plant.maxHeightCm != null &&
    Number(plant.maxHeightCm) > 0.92 * (Number(tank.h) || 0);
  if (tall) return "too tall";

  const wide = spreadCm(plant) > 0.9 * (Number(tank.d) || 0);
  if (wide) return "too wide";

  return null;
}

function commit(state: ScapeState, items: ScapeItem[]): ScapeState {
  const undo = [...state.undo, state.items];
  if (undo.length > UNDO_CAP) undo.shift();
  return { items, undo, redo: [] };
}

function live(state: ScapeState, items: ScapeItem[], key: string): ScapeState {
  if (state.live === key) return { items, undo: state.undo, redo: [], live: key };
  return { ...commit(state, items), live: key };
}

function byId(
  items: ScapeItem[],
  id: string,
  fn: (i: ScapeItem) => ScapeItem,
): ScapeItem[] | null {
  let changed = false;
  const next = items.map((i) => {
    if (i.id !== id) return i;
    changed = true;
    return fn(i);
  });
  return changed ? next : null;
}

function dupId(state: ScapeState, id: string): string {
  const taken = new Set(state.items.map((i) => i.id));
  let n = 1;
  let next = `${id}#${n}`;
  while (taken.has(next)) {
    n += 1;
    next = `${id}#${n}`;
  }
  return next;
}

export function reduce(state: ScapeState, action: ScapeAction): ScapeState {
  switch (action.type) {
    case "load":
      return { items: action.items, undo: [], redo: [] };

    case "add":
      return commit(state, [...state.items, action.item]);

    case "duplicate": {
      const src = state.items.find((i) => i.id === action.id);
      if (!src) return state;
      const dup = { ...src, id: dupId(state, action.id), x: src.x + 5 };
      return commit(state, [...state.items, dup]);
    }

    case "remove":
      if (!state.items.some((i) => i.id === action.id)) return state;
      return commit(state, state.items.filter((i) => i.id !== action.id));

    case "move": {
      const next = byId(state.items, action.id, (i) => ({ ...i, x: action.x }));
      return next ? live(state, next, `move:${action.id}`) : state;
    }

    case "scale": {
      if (!Number.isFinite(action.s) || action.s <= 0) return state;
      const next = byId(state.items, action.id, (i) => ({ ...i, s: action.s }));
      return next ? live(state, next, `scale:${action.id}`) : state;
    }

    case "settle":
      return state.live ? { items: state.items, undo: state.undo, redo: state.redo } : state;

    case "layer": {
      const next = byId(state.items, action.id, (i) => ({ ...i, layer: action.layer }));
      return next ? commit(state, next) : state;
    }

    case "flip": {
      const next = byId(state.items, action.id, (i) => ({ ...i, flip: !i.flip }));
      return next ? commit(state, next) : state;
    }

    case "undo": {
      if (state.undo.length === 0) return state;
      const undo = state.undo.slice();
      const items = undo.pop() as ScapeItem[];
      return { items, undo, redo: [...state.redo, state.items] };
    }

    case "redo": {
      if (state.redo.length === 0) return state;
      const redo = state.redo.slice();
      const items = redo.pop() as ScapeItem[];
      return { items, undo: [...state.undo, state.items], redo };
    }

    default:
      return state;
  }
}
