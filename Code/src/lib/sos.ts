export interface SosOption {
  label: string;
  next?: string;
  result?: string;
}

export interface SosQuestion {
  type?: string;
  text: string;
  options: SosOption[];
}

export interface SosGuide {
  heading: string;
  paragraphs: string[];
  items: string[];
}

export interface SosResult {
  verdict: string;
  steps: string[];
  not_do: string[];
  confidence: string;
  why: string;
  followup: string;
  guide?: SosGuide[];
  reviewNote?: string;
}

export interface Bundle {
  start: string;
  flow: Record<string, SosQuestion>;
  results: Record<string, SosResult>;
}

export interface SosState {
  node: string;
  result: string | null;
  history: string[];
}

export function createState(bundle: Bundle): SosState {
  return { node: bundle.start, result: null, history: [] };
}

export function restart(bundle: Bundle): SosState {
  return createState(bundle);
}

export function step(bundle: Bundle, state: SosState, optionIndex: number): SosState {
  if (state.result !== null) return state; // already on a result: nothing to choose
  const q = bundle.flow[state.node];
  if (!q) return state;
  const opt = q.options[optionIndex];
  if (!opt) return state;
  if (opt.next != null) {
    return { node: opt.next, result: null, history: [...state.history, state.node] };
  }
  if (opt.result != null) {
    return { node: state.node, result: opt.result, history: [...state.history, state.node] };
  }
  return state;
}

export function back(state: SosState): SosState {
  if (state.history.length === 0) return state;
  const history = state.history.slice(0, -1);
  return { node: state.history[history.length]!, result: null, history }; // in range: history non-empty, so history.length is the last index
}

export interface SosReducer {
  step: (state: SosState, optionIndex: number) => SosState;
  back: (state: SosState) => SosState;
  restart: () => SosState;
}

export function makeReducer(bundle: Bundle): SosReducer {
  return {
    step: (state, optionIndex) => step(bundle, state, optionIndex),
    back: (state) => back(state),
    restart: () => restart(bundle),
  };
}

export function validateBundle(bundle: Bundle): string[] {
  const errors: string[] = [];
  const flow = bundle?.flow ?? {};
  const results = bundle?.results ?? {};
  const start = bundle?.start;

  const startMissing = !start || flow[start] == null;
  if (startMissing) errors.push(`start "${start ?? ""}" is not a flow node`);

  const nextEdges: Record<string, string[]> = {};
  for (const [id, q] of Object.entries(flow)) {
    for (const opt of q.options ?? []) {
      if (opt.next != null && opt.result != null) {
        errors.push(`node "${id}" option "${opt.label}" has both next and result`);
      } else if (opt.next == null && opt.result == null) {
        errors.push(`node "${id}" option "${opt.label}" has neither next nor result`);
      } else if (opt.next != null) {
        if (flow[opt.next]) nextEdges[id] = (nextEdges[id] ?? []).concat(opt.next);
        else errors.push(`node "${id}" option "${opt.label}" next "${opt.next}" is not a flow node`);
      } else {
        if (opt.result != null && !results[opt.result]) {
          errors.push(`node "${id}" option "${opt.label}" result "${opt.result}" is not a result`);
        }
      }
    }
  }

  const seenCycles = new Set<string>();
  const done = new Set<string>();
  const dfs = (n: string): void => {
    if (isInStack(n, stack)) {
      const ring = stack.slice(stack.indexOf(n));
      pushCycle(ring, seenCycles, errors);
      return;
    }
    if (done.has(n)) return;
    stack.push(n);
    for (const m of nextEdges[n] ?? []) dfs(m);
    stack.pop();
    done.add(n);
  };
  const stack: string[] = [];
  for (const id of Object.keys(flow)) dfs(id);

  if (!startMissing) {
    const reachableNodes = new Set<string>();
    const reachableResults = new Set<string>();
    const queue: string[] = [start!];
    while (queue.length) {
      const n = queue.pop()!;
      if (reachableNodes.has(n)) continue;
      reachableNodes.add(n);
      for (const opt of flow[n]?.options ?? []) {
        if (opt.next != null && flow[opt.next]) queue.push(opt.next);
        if (opt.result != null && results[opt.result]) reachableResults.add(opt.result);
      }
    }
    for (const id of Object.keys(flow)) {
      if (!reachableNodes.has(id)) errors.push(`unreachable node "${id}"`);
    }
    for (const slug of Object.keys(results)) {
      if (!reachableResults.has(slug)) errors.push(`unreachable result "${slug}"`);
    }
  }

  const seen = new Set<string>();
  return errors.filter((e) => (seen.has(e) ? false : (seen.add(e), true)));
}

function isInStack(n: string, stack: string[]): boolean {
  return stack.indexOf(n) !== -1;
}

function pushCycle(ring: string[], seen: Set<string>, errors: string[]): void {
  if (ring.length === 0) return;
  let best = ring.slice();
  for (let k = 1; k < ring.length; k++) {
    const rot = ring.slice(k).concat(ring.slice(0, k));
    if (rot.join(",") < best.join(",")) best = rot;
  }
  const key = best.concat(best[0]!).join(" -> "); // in range: ring.length > 0 checked above
  if (!seen.has(key)) {
    seen.add(key);
    errors.push(`cycle: ${key}`);
  }
}
