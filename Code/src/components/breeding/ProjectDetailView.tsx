import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { FluidContainer, PageHeader } from "../ui/page";
import { useTanks } from "../../hooks/useTanks";
import { useTankStock } from "../../hooks/useTankStock";
import { useBreedingProject } from "../../hooks/useBreeding";
import { breedingRepo } from "../../lib/repos/breeding";
import { presetById } from "../../lib/breedingPresets";
import {
  FRY_STAGES, GENERATION_TAGS, PROJECT_STATUSES, currentStage, label, projectTimeline, siblingPairing,
  type Parent, type ProjectStatus,
} from "../../lib/breeding";
import { showMessage } from "../../lib/confirm";
import { useBreedingStore } from "../../state/breeding";
import LogSpawnModal from "./LogSpawnModal";
import SpawnParameterChart from "./SpawnParameterChart";
import { ClutchDialog, ConditioningDialog, CullingDialog, ExpenseDialog, FeedingDialog, GrowthDialog, MetricsDialog, RecoveryDialog } from "./LogForms";
import ParentPicker from "./ParentPicker";
import ProjectDetailsEditor from "./ProjectDetailsEditor";

type Dlg = "conditioning" | "clutch" | "metrics" | "feeding" | "culling" | "growth" | "expense" | "recovery" | null;

export default function ProjectDetailView() {
  const { id = "" } = useParams();
  const { data: detail, isLoading } = useBreedingProject(id);
  const { data: tanks } = useTanks();
  const qc = useQueryClient();
  const modal = useBreedingStore((s) => s.modal);
  const [dlg, setDlg] = useState<Dlg>(null);
  const stock = useTankStock(detail?.project.primary_tank_id ?? "", { enabled: !!detail });

  if (isLoading) return <FluidContainer><p className="text-[var(--neu-text-muted)]">Loading…</p></FluidContainer>;
  if (!detail) return <FluidContainer><p className="text-[var(--neu-text)]">Project not found. <Link to="/breeding" className="underline">Back to breeding</Link></p></FluidContainer>;

  const p = detail.project;
  const parents = JSON.parse(p.parents_json || "[]") as Parent[];
  const preset = p.preset_template_id ? presetById(p.preset_template_id) : undefined;
  const stage = currentStage(detail.feeding);
  const stageIdx = stage ? FRY_STAGES.indexOf(stage) : -1;
  const tankNames = [p.primary_tank_id, p.growout_tank_id]
    .filter((t): t is string => !!t).map((t) => (tanks ?? []).find((x) => x.id === t)?.name ?? t).join(", ");
  const fishName = (fid: string) => stock.data?.items.find((i) => i.fish.id === fid)?.fish.name ?? fid;
  const close = () => setDlg(null);
  const saveParents = async (next: Parent[]) => {
    try {
      await breedingRepo.updateParents(p.id, next);
      await qc.invalidateQueries({ queryKey: ["breeding-projects"] });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The parents could not be saved.");
    }
  };

  const changeStatus = async (v: string) => {
    try {
      await breedingRepo.updateProjectStatus(p.id, v as ProjectStatus);
      await qc.invalidateQueries({ queryKey: ["breeding-projects"] });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The status could not be changed.");
    }
  };
  const actions: [Dlg, string][] = [
    ["conditioning", "Log conditioning"], ["clutch", "New clutch"], ["metrics", "Clutch metrics"],
    ["feeding", "Log feeding stage"], ["culling", "Culling / distribution"],
    ["growth", "Log growth"], ["expense", "Log expense"], ["recovery", "Parent recovery"],
  ];

  return (
    <FluidContainer>
      <PageHeader
        title={p.title}
        badges={<span className="neu-chip px-2 py-0.5 text-xs whitespace-nowrap">{label(p.generation_tag)}</span>}
        toolbar={
          <div className="flex items-center gap-2">
            <Label htmlFor="bd-status">Status</Label>
            <select id="bd-status" className="neu-inset" value={p.status} onChange={(e) => changeStatus(e.target.value)}>
              {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          </div>
        }
        actions={<Link to="/breeding" className="neu-btn whitespace-nowrap">← Breeding</Link>}
      />
      <p className="text-sm text-[var(--neu-text-muted)]">
        {p.species_name}{p.scientific_name && <> (<i>{p.scientific_name}</i>)</>} · {tankNames}
      </p>

      <div className="grid gap-3 xl:grid-cols-2">
        <section className="neu-raised p-4">
          <h2 className="mb-2 font-medium text-[var(--neu-text)]">Timeline</h2>
          <ol aria-label="Timeline" className="grid gap-2">
            {projectTimeline(detail).map((e, i) => (
              <li key={i} className="neu-inset p-2 text-sm">
                <span className="text-xs text-[var(--neu-text-muted)]">{e.date}</span>{" "}
                <span className="text-[var(--neu-text)]">{e.title}</span>
                {e.detail && <span className="text-[var(--neu-text-muted)]"> — {e.detail}</span>}
              </li>
            ))}
          </ol>
        </section>

        <div className="grid content-start gap-3">
          <ProjectDetailsEditor project={p} />
          <section className="neu-raised p-4">
            <h2 className="mb-2 font-medium text-[var(--neu-text)]">Fry feeding</h2>
            <ol aria-label="Fry feeding stages" className="grid gap-2">
              {FRY_STAGES.map((s, i) => {
                const foods = preset?.feedingStages.find((x) => x.stage === s)?.foods;
                return (
                  <li key={s} aria-current={i === stageIdx ? "step" : undefined}
                    className={`${i === stageIdx ? "neu-pressed" : "neu-inset"} p-2 text-sm`}>
                    <span className="flex items-center gap-1 text-[var(--neu-text)]">
                      {i < stageIdx && <Check size={14} style={{ color: "var(--neu-ok)" }} aria-label="done" />}
                      {label(s)}
                    </span>
                    {foods && <span className="text-xs text-[var(--neu-text-muted)]">{foods.join(", ")}</span>}
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="neu-raised grid gap-2 p-4" aria-label="Lineage">
            <h2 className="font-medium text-[var(--neu-text)]">Lineage</h2>
            <p className="text-sm text-[var(--neu-text)]">
              {GENERATION_TAGS.slice(0, GENERATION_TAGS.indexOf(p.generation_tag) + 1).join(" → ")}
            </p>
            {parents.length === 0 ? (
              <p className="text-xs text-[var(--neu-text-muted)]">No parents recorded yet.</p>
            ) : (
              <ul className="text-sm text-[var(--neu-text)]">
                {parents.map((x, i) => (
                  <li key={i}>{x.role}: {fishName(x.fish_id)}{x.from_batch_code ? ` (from batch ${x.from_batch_code})` : ""}</li>
                ))}
              </ul>
            )}
            <ParentPicker species={p.species_name}
              tanks={[p.primary_tank_id, p.growout_tank_id].filter((t): t is string => !!t).map((t) => ({ id: t, name: (tanks ?? []).find((x) => x.id === t)?.name ?? t }))}
              value={parents} onChange={saveParents} />
            {siblingPairing(parents) && (
              <div role="alert" className="neu-inset p-2 text-sm" style={{ color: "var(--neu-bad)" }}>
                Sibling pairing: these parents come from the same batch, which raises the risk of inbreeding faults. Outcross with unrelated stock when you can.
              </div>
            )}
          </section>
        </div>
      </div>

      <SpawnParameterChart projectId={p.id} />

      <section className="neu-raised p-4" aria-label="Reports">
        <h2 className="mb-2 font-medium text-[var(--neu-text)]">Reports</h2>
        <div className="flex flex-wrap gap-2">
          {[
            [`/breeding/${p.id}/reports/spawning`, "Spawning & Trigger Summary"], [`/breeding/${p.id}/reports/survival`, "Fry Survival & Growth"],
            [`/breeding/${p.id}/reports/genetics`, "Genetic & Culling Log"], [`/breeding/${p.id}/reports/finance`, "Financial & Resource Breakdown"],
            [`/breeding/${p.id}/reports/bap`, "Club BAP form"],
          ].map(([to, text]) => (
            <Link key={to} to={to!} className="neu-chip px-2 py-1 text-xs text-[var(--neu-text)]">{text}</Link>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => useBreedingStore.getState().openModal("logSpawn")}>Log spawn</Button>
        {actions.map(([k, text]) => <Button key={k} type="button" variant="outline" onClick={() => setDlg(k)}>{text}</Button>)}
      </div>
      <LogSpawnModal projectId={p.id} tankId={p.primary_tank_id} open={modal === "logSpawn"} preset={preset}
        onOpenChange={(o) => (o ? useBreedingStore.getState().openModal("logSpawn") : useBreedingStore.getState().closeModal())} />
      {dlg === "conditioning" && <ConditioningDialog open onClose={close} detail={detail} />}
      {dlg === "clutch" && <ClutchDialog open onClose={close} detail={detail} />}
      {dlg === "metrics" && <MetricsDialog open onClose={close} detail={detail} />}
      {dlg === "feeding" && <FeedingDialog open onClose={close} detail={detail} />}
      {dlg === "culling" && <CullingDialog open onClose={close} detail={detail} />}
      {dlg === "growth" && <GrowthDialog open onClose={close} detail={detail} />}
      {dlg === "expense" && <ExpenseDialog open onClose={close} detail={detail} />}
      {dlg === "recovery" && <RecoveryDialog open onClose={close} detail={detail} />}
    </FluidContainer>
  );
}
