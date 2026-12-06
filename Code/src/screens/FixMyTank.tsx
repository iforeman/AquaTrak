import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { FluidContainer, PageHeader } from "../components/ui/page";
import { useTankStock } from "../hooks/useTankStock";
import { useTanks } from "../hooks/useTanks";
import { readingsRepo } from "../lib/repos/readings";
import { careRepo } from "../lib/repos/care";
import { ledgerRepo } from "../lib/repos/ledger";
import { tankInsights } from "../lib/insights";
import {
  SYMPTOMS,
  analyse,
  makeSnapshot,
  compare,
  causeTitle,
  type AnalyseResult,
  type FixSnapshot,
  type SnapshotChange,
} from "../lib/fixMyTank";
import { GuideButton } from '../components/guides/GuideButton';

const useOps = (tankId: string) =>
  useQuery({
    queryKey: ["fix-ops", tankId],
    queryFn: async () => {
      const [readings, careTasks] = await Promise.all([
        readingsRepo.listByTank(tankId || ""),
        careRepo.listByTank(tankId || ""),
      ]);
      return { readings, careTasks };
    },
    enabled: Boolean(tankId),
  });

const useSnapshots = (tankId: string) =>
  useQuery({
    queryKey: ["fix_snapshots", tankId],
    queryFn: async (): Promise<FixSnapshot[]> => {
      const events = await ledgerRepo.listByTank(tankId || "");
      const snaps: FixSnapshot[] = [];
      for (const e of events) {
        if (e.event_type !== "fix_snapshot" || !e.payload_json) continue;
        try {
          snaps.push(JSON.parse(e.payload_json) as FixSnapshot);
        } catch {
        }
      }
      return snaps; // listByTank is newest-first, so [0] is the latest saved.
    },
    enabled: Boolean(tankId),
  });

const changeClass: Record<SnapshotChange, string> = {
  improved: "text-[var(--neu-ok)]",
  same: "text-[var(--neu-text-muted)]",
  worse: "text-[var(--neu-bad)]",
};

export const FixMyTank = () => {
  const { id: tankId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { data: tanks } = useTanks();
  const { data: stockData, isLoading: stockLoading } = useTankStock(tankId || "");
  const { data: opsData, isLoading: opsLoading } = useOps(tankId || "");
  const { data: prevSnapshots } = useSnapshots(tankId || "");

  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<AnalyseResult | null>(null);
  const [snapshot, setSnapshot] = useState<FixSnapshot | null>(null);
  const [baseline, setBaseline] = useState<FixSnapshot | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tankName = tanks?.find((t) => t.id === tankId)?.name ?? tankId ?? "This tank";

  const latest = opsData?.readings[0];
  const reading = latest
    ? {
        ammonia: latest.ammonia,
        nitrite: latest.nitrite,
        nitrate: latest.nitrate,
        ph: latest.ph,
        temperature: latest.temperature,
      }
    : null;
  const species = stockData?.stock.map((s) => s.fish) ?? [];
  const insights = stockData && opsData
    ? tankInsights({
        loaded: stockData,
        readings: opsData.readings,
        careTasks: opsData.careTasks,
        now: new Date(),
      })
    : undefined;

  function toggle(id: string) {
    setJustSaved(false);
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
  }

  function runAnalysis() {
    setError(null);
    setJustSaved(false);
    const r = analyse({
      symptoms: selected,
      reading,
      stock: { status: stockData?.status, species },
      insights: insights ?? undefined,
    });
    setResult(r);
    setSnapshot(makeSnapshot(selected, r));
    setBaseline(prevSnapshots?.[0] ?? null);
  }

  async function saveSnapshot() {
    if (!snapshot || !tankId || !result) return;
    setSaving(true);
    setError(null);
    try {
      const top = result.causes[0];
      await ledgerRepo.add(tankId, {
        event_type: "fix_snapshot",
        title: top ? `Fix my tank — ${top.title}` : "Fix my tank snapshot",
        subtitle: `${selected.length} symptom(s); ${result.causes.length} possible cause(s)`,
        payload_json: JSON.stringify(snapshot),
        photo_path: null,
        note: null,
        source_type: "fix_my_tank",
        source_id: null,
      });
      await queryClient.invalidateQueries({ queryKey: ["fix_snapshots", tankId] });
      setJustSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  const changes = snapshot && baseline ? compare(baseline, snapshot) : [];
  const maxScore = result?.causes[0]?.score ?? 0;

  if (stockLoading || !stockData) {
    return <FluidContainer>Loading tank data…</FluidContainer>;
  }

  return (
    <FluidContainer>
      <PageHeader
        level={2}
        title={`Fix my tank — ${tankName}`}
        actions={
          <>
            <GuideButton guide="disease" />
            <Link to={`/tank/${tankId}`}>
              <Button variant="outline" size="sm">Back to tank</Button>
            </Link>
          </>
        }
      />

      <Card size="sm">
        <CardHeader>
          <CardTitle>What's your fish or tank doing?</CardTitle>
          <CardDescription>Tick what you're seeing. The more you pick, the better the diagnosis.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
            {SYMPTOMS.map((s) => {
              const on = selected.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(s.id)}
                  className={`neu-btn flex-col items-start text-left w-full ${on ? "text-[var(--neu-accent-ink)]" : ""}`}
                >
                  <div className="font-medium">{s.label}</div>
                  <div className="text-xs text-[var(--neu-text-muted)]">{s.blurb}</div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid items-start gap-3 xl:grid-cols-2">
      <Card size="sm">
        <CardHeader>
          <CardTitle>What might be causing this?</CardTitle>
          <CardDescription>
            Diagnosed against your latest water reading and tank setup.
            {opsLoading ? " Loading your tank…" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button onClick={runAnalysis} disabled={!opsData}>
            {result ? "Re-run analysis" : "Run analysis"}
          </Button>

          {!result ? (
            <p className="text-sm text-muted-foreground">
              Pick at least one symptom, then run the analysis to see likely causes.
            </p>
          ) : result.causes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No symptoms selected and no concerning reading — your tank looks fine from
              this data.
            </p>
          ) : (
            <ul className="space-y-3">
              {result.causes.map((c) => (
                <li key={c.id}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">
                      {c.title}
                      <span className="ml-2 text-xs text-muted-foreground">score {c.score}</span>
                    </span>
                  </div>
                  <div className="neu-pressed h-4 rounded-full overflow-hidden mt-1">
                    <div
                      className="h-full bg-[var(--neu-accent)] rounded-full"
                      style={{ width: `${maxScore ? Math.round((c.score / maxScore) * 100) : 0}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{c.why}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {result && result.plan.length > 0 && (
        <Card size="sm">
          <CardHeader>
            <CardTitle>What to do</CardTitle>
            <CardDescription>The fix steps for the most likely causes, in order.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal pl-5 space-y-1 text-sm">
              {result.plan.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      <Card size="sm" className={result && result.plan.length > 0 ? "xl:col-span-2" : undefined}>
        <CardHeader>
          <CardTitle>Track your progress</CardTitle>
          <CardDescription>
            Save this diagnosis as a snapshot, then re-run later to see if things improved.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!baseline ? (
            <p className="text-sm text-muted-foreground">
              This is your first snapshot — save it to start tracking progress.
            </p>
          ) : changes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No likely causes in your last snapshot or this one.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {changes.map((c) => (
                <span
                  key={c.causeId}
                  className={`neu-chip ${changeClass[c.change]}`}
                >
                  {causeTitle(c.causeId)} — {c.change}
                </span>
              ))}
            </div>
          )}

          {error && <p role="alert" className="neu-pressed p-3 text-[var(--neu-bad)] text-sm">{error}</p>}
          {justSaved && (
            <p className="neu-pressed p-3 text-[var(--neu-ok)] text-sm">Snapshot saved. Re-run the analysis later to compare.</p>
          )}

          <div className="flex justify-end">
            <Button onClick={saveSnapshot} disabled={!snapshot || saving}>
              {saving ? "Saving…" : "Save snapshot"}
            </Button>
          </div>
        </CardContent>
      </Card>
      </div>
    </FluidContainer>
  );
};

export default FixMyTank;
