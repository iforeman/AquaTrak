import { useEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Label } from '../components/ui/label';
import { Icon, icons } from '../components/icons';
import { Loader } from '../components/Loader';
import { FluidContainer, PageHeader } from '../components/ui/page';
import { plantCatalog } from '../lib/catalog';
import { plantSuits, type LightLevel, type Plant } from '../lib/plantFit';
import {
  ROCK_KINDS,
  WOOD_KINDS,
  type HardscapeKind,
  type ScapeItem,
  type ScapeState,
  fitIssue,
  floorUse,
  initialState,
  reduce,
  spreadCm,
} from '../lib/scape';
import { debouncedSave, scapesRepo } from '../lib/repos/scapes';
import { tanksRepo } from '../lib/repos/tanks';
import { settingsRepo } from '../lib/repos/settings';
import { findTank } from '../lib/tankKits';
import { useUnits } from '../hooks/useUnits';
import { formatLength } from '../lib/units';
import type { Tank } from '../lib/types';

const KIND_SIZE = new Map<string, HardscapeKind>([...ROCK_KINDS, ...WOOD_KINDS].map((k) => [k.kind, k]!));

const STYLES = [
  {
    id: 'nature',
    label: 'Nature',
    tip: 'Asymmetric balance around one dominant stone; plants follow the flow lines. A 50/70/20 split reads naturally.',
  },
  {
    id: 'iwagumi',
    label: 'Iwagumi',
    tip: 'Stones with a carpet only. Golden ratio: one big stone, then stones each ~0.618× smaller, none of a pair.',
  },
  {
    id: 'dutch',
    label: 'Dutch',
    tip: 'Densely planted, no hardscape — plants in vertical columns by colour and height. Trim hard and often.',
  },
  {
    id: 'jungle',
    label: 'Jungle',
    tip: 'Lush, layered overgrowth of stems and ferns. Let it grow, then prune for shape.',
  },
  {
    id: 'biotope',
    label: 'Biotope',
    tip: 'Copy one real water body: match rocks, wood and plants to a single origin habitat.',
  },
  {
    id: 'low-tech',
    label: 'Low-tech',
    tip: 'No CO2, modest light, hardy plants — Java fern, Anubias, moss — on wood and rock.',
  },
] as const;

type StyleId = (typeof STYLES)[number]['id'];

const LIGHT_LEVELS: LightLevel[] = ['Low', 'Medium', 'High'];

const DEFAULT_DIMS = { w: 100, d: 40, h: 40 };

const CANVAS_W = 900;
const CANVAS_H = 520;
const PAD = 30;
const SUBSTRATE = 24;
const SUBSTRATE_TOP = CANVAS_H - SUBSTRATE;

const LAYERS = [
  { value: 0 as const, label: 'Back' },
  { value: 1 as const, label: 'Mid' },
  { value: 2 as const, label: 'Front' },
];

function measure(item: ScapeItem): { wcm: number; hcm: number } {
  if (item.t === 'plant') {
    const wcm = spreadCm(item);
    const hcm = item.maxHeightCm && Number(item.maxHeightCm) > 0 ? Number(item.maxHeightCm) : 8;
    return { wcm, hcm };
  }
  const k = item.kind ? KIND_SIZE.get(item.kind) : undefined;
  return { wcm: k?.w ?? 8, hcm: k?.h ?? 6 };
}

interface Geom {
  pxPerCm: number;
  pyPerCm: number;
}

function makeGeom(dims: { w: number; d: number; h: number }): Geom {
  const pxPerCm = (CANVAS_W - 2 * PAD) / (dims.w || DEFAULT_DIMS.w);
  const pyPerCm = (SUBSTRATE_TOP - PAD) / (dims.h || DEFAULT_DIMS.h);
  return { pxPerCm, pyPerCm };
}

function drawBox(item: ScapeItem, geom: Geom): { left: number; top: number; w: number; h: number } {
  const { wcm, hcm } = measure(item);
  const s = Number(item.s) || 1;
  const w = wcm * s * geom.pxPerCm;
  const h = hcm * s * geom.pyPerCm;
  const left = PAD + item.x * geom.pxPerCm - w / 2;
  const stagger = (2 - item.layer) * (CANVAS_H * 0.045);
  const top = SUBSTRATE_TOP - stagger - h;
  return { left, top, w, h };
}

function clampCenter(centerCm: number, item: ScapeItem, dims: { w: number }): number {
  const half = (measure(item).wcm * (Number(item.s) || 1)) / 2;
  const lo = half;
  const hi = (dims.w || DEFAULT_DIMS.w) - half;
  if (hi < lo) return (dims.w || DEFAULT_DIMS.w) / 2;
  return Math.max(lo, Math.min(hi, centerCm));
}

export function hitTest(items: ScapeItem[], px: number, py: number, dims: { w: number; d: number; h: number }): ScapeItem | null {
  const geom = makeGeom(dims);
  const order = [...items].sort((a, b) => b.layer - a.layer || b.x - a.x);
  for (const item of order) {
    const box = drawBox(item, geom);
    if (px >= box.left && px <= box.left + box.w && py >= box.top && py <= box.top + box.h) return item;
  }
  return null;
}

function paintItem(ctx: CanvasRenderingContext2D, item: ScapeItem, box: { left: number; top: number; w: number; h: number }) {
  const w = Math.max(box.w, 2);
  const h = Math.max(box.h, 2);
  const cx = box.left + w / 2;
  ctx.save();
  if (item.flip) {
    ctx.translate(cx, 0);
    ctx.scale(-1, 1);
    ctx.translate(-cx, 0);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (item.t === 'plant') {
    const stem = item.category === 'Stem';
    ctx.fillStyle = item.category === 'Floating' ? '#3f9b54' : '#2f8f4e';
    if (item.category === 'Floating') {
      ctx.beginPath();
      ctx.ellipse(cx, box.top + h * 0.25, w * 0.5, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (stem) {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const fx = box.left + w * ((i + 0.5) / n);
        ctx.strokeStyle = '#2f8f4e';
        ctx.lineWidth = Math.max(1.5, w * 0.03);
        ctx.beginPath();
        ctx.moveTo(fx, box.top + h);
        ctx.quadraticCurveTo(fx + w * 0.05, box.top + h * 0.5, fx, box.top + h * 0.08);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, box.top + h * 0.6, w * 0.45, h * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.12, box.top + h * 0.5, w * 0.22, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item.t === 'wood') {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = Math.max(3, w * 0.10);
    ctx.beginPath();
    ctx.moveTo(box.left + w * 0.1, box.top + h * 0.95);
    ctx.lineTo(box.left + w * 0.6, box.top + h * 0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(box.left + w * 0.45, box.top + h * 0.7);
    ctx.lineTo(box.left + w * 0.95, box.top + h * 0.55);
    ctx.stroke();
    ctx.lineWidth = Math.max(2, w * 0.06);
    ctx.beginPath();
    ctx.moveTo(box.left + w * 0.4, box.top + h * 0.75);
    ctx.lineTo(box.left + w * 0.25, box.top + h * 0.1);
    ctx.stroke();
  } else {
    const g = ctx.createLinearGradient(0, box.top, 0, box.top + h);
    g.addColorStop(0, '#b9bec7');
    g.addColorStop(1, '#6f757e');
    ctx.fillStyle = g;
    ctx.beginPath();
    const r = Math.min(w, h) * 0.35;
    ctx.moveTo(box.left + r, box.top);
    ctx.lineTo(box.left + w - r, box.top);
    ctx.quadraticCurveTo(box.left + w, box.top, box.left + w, box.top + r);
    ctx.lineTo(box.left + w, box.top + h - r);
    ctx.quadraticCurveTo(box.left + w, box.top + h, box.left + w - r, box.top + h);
    ctx.lineTo(box.left + r, box.top + h);
    ctx.quadraticCurveTo(box.left, box.top + h, box.left, box.top + h - r);
    ctx.lineTo(box.left, box.top + r);
    ctx.quadraticCurveTo(box.left, box.top, box.left + r, box.top);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCanvas(canvas: HTMLCanvasElement, items: ScapeItem[], dims: { w: number; d: number; h: number }, selectedId: string | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const geom = makeGeom(dims);

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  const water = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  water.addColorStop(0, '#e8f7fb');
  water.addColorStop(1, '#c3e6f0');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = '#6b4f2f';
  ctx.fillRect(0, SUBSTRATE_TOP, CANVAS_W, SUBSTRATE);

  const order = [...items].sort((a, b) => a.layer - b.layer || a.x - b.x);
  for (const item of order) paintItem(ctx, item, drawBox(item, geom));

  if (selectedId) {
    const sel = items.find((i) => i.id === selectedId);
    if (sel) {
      const box = drawBox(sel, geom);
      ctx.strokeStyle = '#2563eb';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(box.left - 3, box.top - 3, box.w + 6, box.h + 6);
      ctx.setLineDash([]);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(sel.t === 'plant' ? sel.name ?? 'Plant' : sel.kind ?? 'Item', box.left, box.top - 8);
    }
  }
}

let seed = 0;
const newId = (): string =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `it-${Date.now()}-${(seed += 1)}`);

export const Aquascape = () => {
  const { id: tankId } = useParams<{ id: string }>();
  const { length } = useUnits();

  const [state, dispatch] = useReducer(reduce, initialState as ScapeState);
  const [dims, setDims] = useState(DEFAULT_DIMS);
  const [tank, setTank] = useState<Tank | null>(null);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [style, setStyle] = useState<StyleId>(STYLES[0].id);
  const [light, setLight] = useState<LightLevel>('Low');
  const [co2, setCo2] = useState(false);
  const [loading, setLoading] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastSavedRef = useRef<ScapeItem[] | null>(initialState.items);
  const dragRef = useRef<{ id: string; grabOffset: number } | null>(null);
  const saver = useMemo(() => debouncedSave(), []);
  useEffect(() => saver.flush, [saver]);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const [t, saved, lightVal, co2Val] = await Promise.all([
          tanksRepo.get(tankId ?? ''),
          scapesRepo.load(tankId ?? ''),
          settingsRepo.get(`tank:${tankId}:light`, 'Low'),
          settingsRepo.get(`tank:${tankId}:co2`, 'false'),
        ]);
        if (!alive) return;
        const kit = t ? await findTank(t.tank_kit_id) : null;
        if (!alive) return;
        setTank(t?.id ? t : null);
        setDims(kit ? { w: kit.width_cm || DEFAULT_DIMS.w, d: kit.depth_cm || DEFAULT_DIMS.d, h: kit.height_cm || DEFAULT_DIMS.h } : DEFAULT_DIMS);
        setLight(LIGHT_LEVELS.includes(lightVal as LightLevel) ? (lightVal as LightLevel) : 'Low');
        setCo2(co2Val === 'true');
        dispatch({ type: 'load', items: saved ?? [] });
        lastSavedRef.current = saved ?? [];
        setSelected(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [tankId]);

  useEffect(() => {
    let alive = true;
    plantCatalog()
      .then((list) => alive && setPlants(list))
      .catch((e) => console.error('Failed to load plants:', e));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!tankId) return;
    if (lastSavedRef.current === state.items) return;
    lastSavedRef.current = state.items;
    saver.schedule(tankId, state.items);
  }, [tankId, state.items, saver]);

  useEffect(() => {
    if (canvasRef.current) drawCanvas(canvasRef.current, state.items, dims, selected);
  }, [state.items, dims, selected]);

  const env = { light, co2 };
  const suitablePlants = useMemo(() => plants.filter((p) => plantSuits(p, env)), [plants, light, co2]);

  const geom = useMemo(() => makeGeom(dims), [dims]);

  const misfits = state.items.flatMap((i) => {
    const issue = i.t === 'plant' ? fitIssue(i, dims) : null;
    return issue ? [`${i.name ?? 'Plant'}: ${issue}`] : [];
  });

  const coverage = floorUse(state.items, { w: dims.w, d: dims.d });

  const selectedItem = state.items.find((i) => i.id === selected) ?? null;

  function placePlant(plant: Plant) {
    dispatch({
      type: 'add',
      item: {
        id: newId(),
        t: 'plant',
        name: plant.name,
        x: Math.round(dims.w / 2),
        layer: 0,
        s: 1,
        flip: false,
        category: plant.category,
        maxHeightCm: plant.maxHeightCm,
      },
    });
  }

  function placeRock(rock: HardscapeKind) {
    dispatch({
      type: 'add',
      item: { id: newId(), t: 'rock', kind: rock.kind, x: Math.round(dims.w / 2), layer: 1, s: 1, flip: false },
    });
  }

  function placeWood(wood: HardscapeKind) {
    dispatch({
      type: 'add',
      item: { id: newId(), t: 'wood', kind: wood.kind, x: Math.round(dims.w / 2), layer: 1, s: 1, flip: false },
    });
  }

  const pointAt = (e: PointerEvent<HTMLCanvasElement>): { px: number; py: number; cx: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { px: 0, py: 0, cx: 0 };
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    return { px, py, cx: (px - PAD) / geom.pxPerCm };
  };

  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    const { px, py, cx } = pointAt(e);
    const hit = hitTest(state.items, px, py, dims);
    if (hit) {
      setSelected(hit.id);
      dragRef.current = { id: hit.id, grabOffset: cx - hit.x };
      canvasRef.current?.setPointerCapture?.(e.pointerId);
    } else {
      setSelected(null);
      dragRef.current = null;
    }
  }

  function onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const item = state.items.find((i) => i.id === drag.id);
    if (!item) return;
    const { cx } = pointAt(e);
    const x = clampCenter(cx - drag.grabOffset, item, dims);
    dispatch({ type: 'move', id: drag.id, x: Math.round(x * 10) / 10 });
  }

  function onPointerUp(e: PointerEvent<HTMLCanvasElement>) {
    dragRef.current = null;
    canvasRef.current?.releasePointerCapture?.(e.pointerId);
    dispatch({ type: 'settle' });
  }

  function onKeyDown(e: KeyboardEvent<HTMLCanvasElement>) {
    if (!selectedItem) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const x = clampCenter(selectedItem.x + (e.key === 'ArrowLeft' ? -1 : 1), selectedItem, dims);
      dispatch({ type: 'move', id: selectedItem.id, x });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      dispatch({ type: 'remove', id: selectedItem.id });
      setSelected(null);
    }
  }

  if (loading) {
    return (
      <FluidContainer className="flex min-h-[40vh] items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader className="size-5 animate-spin" />
          <span>Loading scape…</span>
        </div>
      </FluidContainer>
    );
  }

  if (!tank) {
    return (
      <FluidContainer>
        <PageHeader level={2} title="Tank not found" />
        <p className="text-sm text-muted-foreground">This tank no longer exists. It may have been deleted.</p>
        <Link to="/tanks" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <Icon icon={icons.chevronsLeft} className="size-4" />
          <span>Back to tank list</span>
        </Link>
      </FluidContainer>
    );
  }

  const coveragePct = Math.round(coverage * 100);
  const coverageTone = coverage < 0.5 ? 'bg-[var(--neu-ok)]' : coverage < 0.85 ? 'bg-[var(--neu-warn)]' : 'bg-[var(--neu-bad)]';
  const activeStyle = STYLES.find((s) => s.id === style) ?? STYLES[0];

  return (
    <FluidContainer>
      <PageHeader
        level={2}
        title={`Aquascape · ${tank.name}`}
        info="Design a front view of the planted layout. Tap an item to select it, drag to move it, then layer, scale or duplicate it."
      />

      <Card size="sm">
        <CardContent className="flex flex-wrap items-center gap-2">
          <CardTitle>Style</CardTitle>
          {STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStyle(s.id)}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                style === s.id ? 'border-primary bg-primary/10 text-primary' : 'border-input bg-background'
              }`}
            >
              {s.label}
            </button>
          ))}
          <CardDescription className="min-w-60 flex-1">{activeStyle.tip}</CardDescription>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-3">
      <Card size="sm" className="min-w-0 xl:col-span-2">
        <CardHeader>
          <CardTitle>Front view</CardTitle>
          <CardDescription>
            {[dims.w, dims.d, dims.h].map((v) => formatLength(v, length)).join(' × ')} · {state.items.length} item{state.items.length === 1 ? '' : 's'} · tap to select, drag to move
          </CardDescription>
        </CardHeader>
        <CardContent>
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
            onKeyUp={() => dispatch({ type: 'settle' })}
            tabIndex={0}
            className="w-full cursor-pointer touch-none rounded-lg ring-1 ring-foreground/10"
            style={{ height: 'auto' }}
            aria-label="Aquascape front view"
          />

          {state.items.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Placed items">
              {state.items.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  aria-pressed={i.id === selected}
                  onClick={() => setSelected(i.id)}
                  className={`rounded-full border px-2 py-0.5 text-xs ${
                    i.id === selected ? 'border-primary bg-primary/10 text-primary' : 'border-input bg-background'
                  }`}
                >
                  {i.t === 'plant' ? i.name ?? 'Plant' : KIND_SIZE.get(i.kind ?? '')?.label ?? i.kind ?? 'Item'}
                </button>
              ))}
            </div>
          )}

          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Floor use</span>
              <span className="font-medium">{coveragePct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className={`h-full rounded-full ${coverageTone}`} style={{ width: `${coveragePct}%` }} />
            </div>
          </div>

          {misfits.length > 0 && (
            <ul className="mt-3 list-disc pl-5 text-sm text-destructive">
              {misfits.map((m, n) => (
                <li key={n}>{m}</li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="min-w-0 space-y-3">
      <Card size="sm">
        <CardHeader>
          <CardTitle>Selected item</CardTitle>
          <CardDescription>
            {selectedItem
              ? `${selectedItem.t === 'plant' ? selectedItem.name ?? 'Plant' : selectedItem.kind ?? 'Item'} · layer ${
                  LAYERS[selectedItem.layer]?.label
                } · ×${selectedItem.s.toFixed(1)}${selectedItem.flip ? ' · flipped' : ''}`
              : 'Tap an item on the canvas to edit it.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" disabled={state.undo.length === 0} onClick={() => dispatch({ type: 'undo' })}>
              <Icon icon={icons.chevronsLeft} className="mr-1 size-4" />
              <span>Undo</span>
            </Button>
            <Button variant="outline" size="sm" disabled={state.redo.length === 0} onClick={() => dispatch({ type: 'redo' })}>
              <span>Redo</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!selectedItem}
              onClick={() => selected && dispatch({ type: 'duplicate', id: selected })}
            >
              <Icon icon={icons.box} className="mr-1 size-4" />
              <span>Duplicate</span>
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={!selectedItem}
              onClick={() => {
                if (selected) {
                  dispatch({ type: 'remove', id: selected });
                  setSelected(null);
                }
              }}
            >
              <Icon icon={icons.trash} className="mr-1 size-4" />
              <span>Delete</span>
            </Button>
          </div>

          {selectedItem ? (
            <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
              <div>
                <Label className="mb-1.5 block text-sm font-medium">Layer</Label>
                <div className="flex gap-1">
                  {LAYERS.map((L) => (
                    <button
                      key={L.value}
                      type="button"
                      onClick={() => dispatch({ type: 'layer', id: selectedItem.id, layer: L.value })}
                      className={`flex-1 rounded-lg border px-2 py-1 text-xs ${
                        selectedItem.layer === L.value ? 'border-primary bg-primary/10 text-primary' : 'border-input bg-background'
                      }`}
                    >
                      {L.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label className="mb-1.5 block text-sm font-medium">
                  Scale ×{selectedItem.s.toFixed(1)}
                </Label>
                <input
                  type="range"
                  min={0.5}
                  max={3}
                  step={0.1}
                  value={selectedItem.s}
                  onChange={(e) => dispatch({ type: 'scale', id: selectedItem.id, s: Number(e.target.value) })}
                  onPointerUp={() => dispatch({ type: 'settle' })}
                  onKeyUp={() => dispatch({ type: 'settle' })}
                  aria-label="Scale"
                  className="w-full"
                />
              </div>
              <div>
                <Label className="mb-1.5 block text-sm font-medium">Flip</Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => dispatch({ type: 'flip', id: selectedItem.id })}
                  className="w-full"
                >
                  <Icon icon={icons.edit} className="mr-1 size-4" />
                  <span>{selectedItem.flip ? 'Unflip' : 'Flip L/R'}</span>
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>Palette</CardTitle>
          <CardDescription>Tap to drop an item in the middle of the tank. Plants shown suit {tank.name} at {light} light, CO2 {co2 ? 'on' : 'off'}.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <div className="mb-2 text-sm font-medium">Rocks</div>
            <div className="flex flex-wrap gap-2">
              {ROCK_KINDS.map((k) => (
                <Button key={k.kind} variant="outline" size="sm" onClick={() => placeRock(k)}>
                  <Icon icon={icons.plus} className="mr-1 size-4" />
                  <span>{k.label}</span>
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-sm font-medium">Woods</div>
            <div className="flex flex-wrap gap-2">
              {WOOD_KINDS.map((k) => (
                <Button key={k.kind} variant="outline" size="sm" onClick={() => placeWood(k)}>
                  <Icon icon={icons.plus} className="mr-1 size-4" />
                  <span>{k.label}</span>
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-3">
              <span className="text-sm font-medium">Plants</span>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <select
                  value={light}
                  onChange={(e) => setLight(e.target.value as LightLevel)}
                  className="h-7 rounded border border-input bg-transparent px-1.5 text-xs outline-none"
                >
                  {LIGHT_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l} light
                    </option>
                  ))}
                </select>
                <input type="checkbox" checked={co2} onChange={(e) => setCo2(e.target.checked)} className="h-3.5 w-3.5" />
                <span>CO2</span>
              </label>
            </div>
            {suitablePlants.length ? (
              <div className="flex flex-wrap gap-2 xl:max-h-[32rem] xl:overflow-y-auto xl:p-1">
                {suitablePlants.map((p) => (
                  <Button key={p.name} variant="outline" size="sm" onClick={() => placePlant(p)} title={`${p.category ?? ''} · max ${p.maxHeightCm ?? '—'} cm`}>
                    <Icon icon={icons.plus} className="mr-1 size-4" />
                    <span>{p.name}</span>
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No plants suit this tank at the current light / CO2. Loosen the light or a plant's needs elsewhere.</p>
            )}
          </div>
        </CardContent>
      </Card>
      </div>
      </div>
    </FluidContainer>
  );
};

export default Aquascape;
