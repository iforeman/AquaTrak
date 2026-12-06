import { useReducer } from "react";
import {
  makeReducer,
  type Bundle,
  type SosResult,
  type SosState,
} from "../lib/sos";

type Action =
  | { kind: "step"; optionIndex: number }
  | { kind: "back" }
  | { kind: "restart" };

export default function SosRunner({
  bundle,
  resultLinks,
}: {
  bundle: Bundle;
  resultLinks?: Record<string, string>;
}) {
  const bound = makeReducer(bundle);
  const [state, dispatch] = useReducer(
    (s: SosState, a: Action): SosState =>
      a.kind === "restart"
        ? bound.restart()
        : a.kind === "back"
          ? bound.back(s)
          : bound.step(s, a.optionIndex),
    bound.restart(),
  );

  if (state.result !== null) {
    const r = bundle.results[state.result];
    if (!r) return null; // malformed: a valid bundle never reaches this
    return (
      <SosResultCard
        r={r}
        link={resultLinks?.[state.result]}
        onBack={() => dispatch({ kind: "back" })}
        onRestart={() => dispatch({ kind: "restart" })}
      />
    );
  }
  return <SosQuestionView bundle={bundle} state={state} dispatch={dispatch} />;
}

export function SosResultCard({
  r,
  link,
  onBack,
  onRestart,
}: {
  r: SosResult;
  link?: string;
  onBack: () => void;
  onRestart: () => void;
}) {
  return (
    <div className="min-w-0">
      <div className="neu-raised grid gap-4 p-4 xl:grid-cols-2">
        <div className="xl:col-span-2">
          <div className="mb-1 text-xs font-semibold text-[var(--neu-text)] uppercase">
            Diagnosis
          </div>
          <h2 className="text-2xl font-semibold text-[var(--neu-text)]">{r.verdict}</h2>
        </div>

        {r.steps[0] ? (
          <div>
            <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-2 uppercase">
              Do this first
            </h2>
            <p className="text-sm">{r.steps[0]}</p>
          </div>
        ) : null}

        {r.steps.length > 1 ? (
          <div>
            <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-2 uppercase">
              Then
            </h2>
            <ol className="list-decimal list-inside text-sm space-y-1">
              {r.steps.slice(1).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        ) : null}

        {r.not_do.length > 0 ? (
          <div>
            <h2 className="text-xs font-semibold text-[var(--neu-bad)] mb-2 uppercase">
              What not to do
            </h2>
            <ul className="list-disc list-inside text-sm space-y-1">
              {r.not_do.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {r.confidence ? (
          <div>
            <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-2 uppercase">
              How sure are we?
            </h2>
            <p className="text-sm">{r.confidence}</p>
          </div>
        ) : null}

        {r.why ? (
          <div>
            <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-2 uppercase">
              Why this happens
            </h2>
            <p className="text-sm">{r.why}</p>
          </div>
        ) : null}

        {r.followup ? (
          <div>
            <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-2 uppercase">
              If that doesn’t fix it
            </h2>
            <p className="text-sm">{r.followup}</p>
          </div>
        ) : null}

        <div className="flex gap-3 pt-2 xl:col-span-2">
          <button
            onClick={onBack}
            className="neu-btn flex-1"
          >
            Back
          </button>
          <button
            onClick={onRestart}
            className="neu-btn flex-1"
          >
            Restart
          </button>
        </div>
      </div>

      {link ? (
        <div className="mt-3">
          <a
            href={link}
            className="inline-flex items-center text-sm font-medium text-[var(--neu-accent-ink)] hover:underline transition-colors"
          >
            Read the full guide for this type →
          </a>
        </div>
      ) : null}

      {r.reviewNote ? (
        <div className="mt-3 neu-pressed p-3 text-[var(--neu-warn)]">
          <div className="text-sm font-semibold">
            Check dosing with a vet / product label
          </div>
          <p className="text-xs text-[var(--neu-warn)] mt-1">{r.reviewNote}</p>
        </div>
      ) : null}

      {r.guide && r.guide.length > 0 ? (
        <div className="neu-raised mt-3 grid gap-4 p-4 xl:grid-cols-2">
          {r.guide.map((g, i) => (
            <div key={i} className="space-y-1">
              <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-1 uppercase">
                {g.heading}
              </h2>
              {g.paragraphs.map((p, j) => (
                <p key={j} className="text-sm text-[var(--neu-text)]">{p}</p>
              ))}
              {g.items.length > 0 ? (
                <ul className="list-disc list-inside text-sm text-[var(--neu-text)] space-y-1">
                  {g.items.map((it, k) => (
                    <li key={k}>{it}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

    </div>
  );
}

function SosQuestionView({
  bundle,
  state,
  dispatch,
}: {
  bundle: Bundle;
  state: SosState;
  dispatch: (a: Action) => void;
}) {
  const q = bundle.flow[state.node];
  if (!q) return null; // malformed: a valid bundle never reaches this
  return (
    <div className="min-w-0">
      <div className="neu-raised p-4">
        <div className="mb-1 text-xs font-semibold text-[var(--neu-text)] uppercase">
          Question {state.history.length + 1}
        </div>
        <h2 className="text-2xl font-semibold text-[var(--neu-text)] mb-4">{q.text}</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {q.options.map((o, i) => (
            <button
              key={i}
              onClick={() => dispatch({ kind: "step", optionIndex: i })}
              className="neu-btn text-left w-full"
            >
              <div className="font-medium">{o.label}</div>
            </button>
          ))}
        </div>
        <div className="flex justify-between mt-8">
          <button
            onClick={() => dispatch({ kind: "back" })}
            disabled={state.history.length === 0}
            className="neu-btn"
          >
            Back
          </button>
          <button
            onClick={() => dispatch({ kind: "restart" })}
            className="neu-btn"
          >
            Restart
          </button>
        </div>
      </div>
    </div>
  );
}
