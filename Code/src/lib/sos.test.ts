import { describe, it, expect } from "vitest";
import {
  validateBundle,
  makeReducer,
  createState,
  restart,
  step,
  back,
  type Bundle,
  type SosResult,
} from "./sos";

const R = (slug: string, verdict = `Verdict ${slug}`): SosResult => ({
  verdict,
  steps: [`Step one — ${slug}`, `Step two — ${slug}`, `Step three — ${slug}`],
  not_do: [`Avoid ${slug} mistake one`],
  confidence: "high",
  why: `Why it happens for ${slug}`,
  followup: `Follow-up for ${slug}`,
});

const VALID: Bundle = {
  start: "q1",
  flow: {
    q1: { text: "First question?", options: [{ label: "a", next: "q2" }, { label: "b", result: "r1" }] },
    q2: { text: "Second question?", options: [{ label: "c", result: "r2" }, { label: "d", next: "q3" }] },
    q3: { text: "Third question?", options: [{ label: "e", result: "r3" }] },
  },
  results: { r1: R("r1"), r2: R("r2"), r3: R("r3") },
};

describe("validateBundle — valid tree", () => {
  it("reports no problems for a sound bundle", () => {
    expect(validateBundle(VALID)).toEqual([]);
  });
});

describe("validateBundle — broken edges", () => {
  it("flags a next that points at a missing node", () => {
    const b: Bundle = {
      ...VALID,
      flow: { ...VALID.flow, q1: { text: "q", options: [{ label: "x", next: "nope" }] } },
    };
    expect(validateBundle(b)).toEqual(expect.arrayContaining([expect.stringMatching(/next "nope" is not a flow node/)]));
  });

  it("flags a result that points at a missing slug", () => {
    const b: Bundle = {
      ...VALID,
      flow: { ...VALID.flow, q1: { text: "q", options: [{ label: "x", result: "nope" }] } },
    };
    expect(validateBundle(b)).toEqual(expect.arrayContaining([expect.stringMatching(/result "nope" is not a result/)]));
  });

  it("flags every option that has both next and result", () => {
    const b: Bundle = {
      ...VALID,
      flow: { ...VALID.flow, q1: { text: "q", options: [{ label: "x", next: "q2", result: "r1" }] } },
    };
    expect(validateBundle(b)).toEqual(expect.arrayContaining([expect.stringMatching(/has both next and result/)]));
  });

  it("flags every option that has neither next nor result", () => {
    const b: Bundle = {
      ...VALID,
      flow: { ...VALID.flow, q1: { text: "q", options: [{ label: "x" }] } },
    };
    expect(validateBundle(b)).toEqual(expect.arrayContaining([expect.stringMatching(/has neither next nor result/)]));
  });

  it("flags a start that is not a flow node", () => {
    expect(validateBundle({ ...VALID, start: "nope" })).toEqual(
      expect.arrayContaining([expect.stringMatching(/start "nope" is not a flow node/)]),
    );
  });
});

describe("validateBundle — reachable + acyclic", () => {
  it("flags an unreachable node", () => {
    const b: Bundle = {
      ...VALID,
      flow: { ...VALID.flow, qz: { text: "dead end", options: [{ label: "z", result: "r1" }] } },
    };
    expect(validateBundle(b)).toEqual(expect.arrayContaining([expect.stringMatching(/unreachable node "qz"/)]));
  });

  it("flags an unreachable result", () => {
    const b: Bundle = { ...VALID, results: { ...VALID.results, ghost: R("ghost") } };
    expect(validateBundle(b)).toEqual(expect.arrayContaining([expect.stringMatching(/unreachable result "ghost"/)]));
  });

  it("flags a cycle in the next-edge graph", () => {
    const b: Bundle = {
      start: "a",
      flow: {
        a: { text: "a?", options: [{ label: "1", next: "b" }] },
        b: { text: "b?", options: [{ label: "2", next: "a" }] },
      },
      results: {},
    };
    expect(validateBundle(b)).toEqual(expect.arrayContaining([expect.stringMatching(/cycle: a -> b -> a/)]));
  });

  it("reports the same 2-cycle once regardless of starting node", () => {
    const b: Bundle = {
      start: "a",
      flow: {
        a: { text: "a?", options: [{ label: "1", next: "b" }] },
        b: { text: "b?", options: [{ label: "2", next: "a" }] },
      },
      results: {},
    };
    const cycles = validateBundle(b).filter((e) => e.startsWith("cycle:"));
    expect(cycles).toHaveLength(1);
    expect(cycles[0]).toBe("cycle: a -> b -> a");
  });

  it("flags a self cycle (a node pointing at itself)", () => {
    const b: Bundle = {
      start: "a",
      flow: { a: { text: "a?", options: [{ label: "1", next: "a" }, { label: "2", result: "r1" }] } },
      results: { r1: R("r1") },
    };
    expect(validateBundle(b)).toEqual(expect.arrayContaining([expect.stringMatching(/cycle: a -> a/)]));
  });
});

describe("reducer — step / back / restart", () => {
  it("creates state at the entry question", () => {
    const s = createState(VALID);
    expect(s.node).toBe("q1");
    expect(s.result).toBeNull();
    expect(s.history).toEqual([]);
  });

  it("walks a branch to a result and records the path in history", () => {
    const r = makeReducer(VALID);
    let s = r.restart();
    s = r.step(s, 1); // q1 --b--> r1
    expect(s.result).toBe("r1");
    expect(s.history).toEqual(["q1"]);
  });

  it("advances through a next edge, then resolves, then backs to the last question", () => {
    const r = makeReducer(VALID);
    let s = r.restart();
    s = r.step(s, 0); // q1 --a--> q2
    expect(s.node).toBe("q2");
    expect(s.history).toEqual(["q1"]);
    s = r.step(s, 1); // q2 --d--> q3
    expect(s.node).toBe("q3");
    expect(s.history).toEqual(["q1", "q2"]);
    s = r.step(s, 0); // q3 --e--> r3
    expect(s.result).toBe("r3");
    expect(s.history).toEqual(["q1", "q2", "q3"]);
    s = r.back(s); // back to the question that produced r3
    expect(s.result).toBeNull();
    expect(s.node).toBe("q3");
    expect(s.history).toEqual(["q1", "q2"]);
    s = r.back(s); // back to q2
    expect(s.node).toBe("q2");
    expect(s.history).toEqual(["q1"]);
  });

  it("restart clears the whole history", () => {
    const r = makeReducer(VALID);
    let s = r.restart();
    s = r.step(s, 0);
    s = r.step(s, 1);
    s = r.step(s, 0);
    expect(s.result).toBe("r3");
    expect(r.restart()).toEqual(createState(VALID));
  });

  it("back at the start is a no-op (same state object)", () => {
    const s = createState(VALID);
    expect(back(s)).toBe(s);
  });

  it("step on a finished tree is a no-op and back returns to the last question", () => {
    const r = makeReducer(VALID);
    let s = r.restart();
    s = r.step(s, 0); // q1 --a--> q2
    s = r.step(s, 1); // q2 --d--> q3
    s = r.step(s, 0); // q3 --e--> r3
    const finished = s;
    expect(finished.result).toBe("r3");
    expect(finished.history).toEqual(["q1", "q2", "q3"]);
    expect(step(VALID, finished, 0)).toBe(finished);
    expect(back(finished)).toEqual({ node: "q3", result: null, history: ["q1", "q2"] });
  });

  it("a bad option index is a no-op on the current question", () => {
    const s = createState(VALID);
    expect(step(VALID, s, 9)).toBe(s);
  });

  it("the top-level step and makeReducer.step agree", () => {
    const s = createState(VALID);
    expect(makeReducer(VALID).step(s, 1)).toEqual(step(VALID, s, 1));
  });

  it("restart equals createState for a fresh tree", () => {
    expect(restart(VALID)).toEqual(createState(VALID));
  });
});
