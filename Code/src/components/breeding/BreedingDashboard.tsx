import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { DenseTable, FluidContainer, PageHeader } from "../ui/page";
import FryFeedingTimerWidget from "./FryFeedingTimerWidget";
import NewProjectDialog from "./NewProjectDialog";
import { useAllBreedingProjects, useBreedingBatches } from "../../hooks/useBreeding";
import { breedingRepo } from "../../lib/repos/breeding";
import { askConfirm, showMessage } from "../../lib/confirm";
import { useTanks } from "../../hooks/useTanks";
import { PROJECT_STATUSES, label, survivalRate, type ProjectStatus } from "../../lib/breeding";
import { presetById } from "../../lib/breedingPresets";
import { useBreedingStore } from "../../state/breeding";
import { GuideButton } from '../guides/GuideButton';

const STATUS_COLOUR: Record<ProjectStatus, string> = {
  Planning: "var(--neu-text-muted)",
  Conditioning: "var(--neu-accent-ink)",
  Spawning_Attempt: "var(--neu-accent-ink)",
  Incubating: "var(--neu-accent-ink)",
  Fry_Rearing: "var(--neu-ok)",
  Completed: "var(--neu-ok)",
  Paused: "var(--neu-bad)",
};

export default function BreedingDashboard() {
  const [view, setView] = useState<"projects" | "batches" | "away" | "reports">("projects");
  const { statusFilter, setStatusFilter, modal, openModal, closeModal, startTimer } = useBreedingStore();
  const { data: all } = useAllBreedingProjects();
  const projects = (all ?? []).filter((p) => !p.archived_at);
  const putAway = (all ?? []).filter((p) => p.archived_at);
  const qc = useQueryClient();
  const act = async (run: () => Promise<unknown>) => {
    try {
      await run();
      await qc.invalidateQueries({ queryKey: ["breeding-projects"] });
      await qc.invalidateQueries({ queryKey: ["budget"] });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : String(e));
    }
  };
  const del = (id: string, title: string) => act(async () => {
    if (await askConfirm(`Delete "${title}" and all its logs? This cannot be undone.`)) await breedingRepo.deleteProject(id);
  });
  const { data: batches } = useBreedingBatches();
  const { data: tanks } = useTanks();
  const tankName = (id: string | null) => (tanks ?? []).find((t) => t.id === id)?.name ?? "";
  const shown = projects.filter((p) => statusFilter === "All" || p.status === statusFilter);

  return (
    <FluidContainer>
      <PageHeader
        title="Breeding & Propagation"
        actions={
          <>
            <GuideButton guide="breeding" />
            <FryFeedingTimerWidget />
            <Button type="button" onClick={() => openModal("newProject")}><Plus size={16} aria-hidden /> New project from preset</Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div role="tablist" aria-label="Breeding views" className="flex flex-wrap gap-2">
        {([["projects", "Projects"], ["batches", "Active batches"], ["away", "Put away"], ["reports", "Reports"]] as const).map(([v, text]) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} data-active={view === v ? "true" : undefined}
            className="neu-btn" onClick={() => setView(v)}>{text}</button>
        ))}
      </div>
      {view === "projects" ? (
          <div className="ml-auto flex items-center gap-2">
            <Label htmlFor="breeding-status">Status</Label>
            <select id="breeding-status" className="neu-inset" value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | "All")}>
              <option value="All">All</option>
              {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          </div>
      ) : null}
      </div>

      {view === "projects" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3">
            {shown.map((p) => (
              <div key={p.id} className="grid gap-2">
              <Link to={`/breeding/${p.id}`} className="neu-raised grid gap-1 rounded-[var(--neu-radius-lg)] p-4 text-[var(--neu-text)]">
                <span className="font-semibold">{p.title}</span>
                <span className="text-sm text-[var(--neu-text-muted)]">{p.species_name}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="neu-chip px-2 py-0.5">{label(p.generation_tag)}</span>
                  <span className="neu-chip px-2 py-0.5" style={{ color: STATUS_COLOUR[p.status] }}>{label(p.status)}</span>
                </span>
                {tankName(p.primary_tank_id) && <span className="text-sm text-[var(--neu-text-muted)]">{tankName(p.primary_tank_id)}</span>}
                {p.batch_count > 0 && (
                  <span className="text-sm text-[var(--neu-text-muted)]">
                    Survival {survivalRate(p.current_count, p.initial_count)}% ({p.current_count} of {p.initial_count})
                  </span>
                )}
              </Link>
              <span className="flex gap-2">
                <Button type="button" size="sm" variant="outline" aria-label={`Delete ${p.title}`} onClick={() => del(p.id, p.title)}>Delete</Button>
                {p.successful && <Button type="button" size="sm" variant="outline" aria-label={`Put away ${p.title}`}
                  onClick={() => act(() => breedingRepo.archiveProject(p.id, new Date().toISOString().slice(0, 10)))}>Put away</Button>}
              </span>
              </div>
            ))}
            {shown.length === 0 && <p className="text-sm text-[var(--neu-text-muted)]">No projects here yet.</p>}
          </div>
        </>
      ) : view === "away" ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3">
          {putAway.map((p) => (
            <div key={p.id} className="neu-raised grid gap-1 rounded-[var(--neu-radius-lg)] p-4 text-[var(--neu-text)]">
              <Link to={`/breeding/${p.id}`} className="font-semibold">{p.title}</Link>
              <span className="text-sm text-[var(--neu-text-muted)]">{p.species_name}</span>
              <span className="text-sm text-[var(--neu-text-muted)]">Put away {p.archived_at}</span>
              <span className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => act(() => breedingRepo.unarchiveProject(p.id))}>Bring back</Button>
                <Button type="button" size="sm" variant="outline" aria-label={`Delete ${p.title}`} onClick={() => del(p.id, p.title)}>Delete</Button>
              </span>
            </div>
          ))}
          {putAway.length === 0 && <p className="text-sm text-[var(--neu-text-muted)]">Nothing put away.</p>}
        </div>
      ) : view === "reports" ? (
        <div>
          <DenseTable label="Breeding reports" cols={["18%", "16%", "16%", "8%", "10%", "auto"]} className="text-[var(--neu-text)]">
            <thead>
              <tr>{["Project", "Species", "Status", "Spawns", "Survival", "Reports"].map((h) => <th key={h}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {(all ?? []).map((p) => (
                <tr key={p.id}>
                  <td className="truncate" title={p.title}>{p.title}</td>
                  <td className="truncate" title={p.species_name ?? undefined}>{p.species_name}</td>
                  <td className="whitespace-nowrap">{p.archived_at ? `Put away ${p.archived_at}` : label(p.status)}</td>
                  <td className="whitespace-nowrap">{p.spawn_count}</td>
                  <td className="whitespace-nowrap">{p.batch_count > 0 ? `${survivalRate(p.current_count, p.initial_count)}%` : "—"}</td>
                  <td>
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {(["spawning", "survival", "genetics", "finance", "bap"] as const).map((k) => (
                      <Link key={k} to={`/breeding/${p.id}/reports/${k}`} className="whitespace-nowrap underline">{k === "bap" ? "BAP" : label(k)}</Link>
                    ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </DenseTable>
          {(all ?? []).length === 0 && <p className="p-2 text-sm text-[var(--neu-text-muted)]">No projects yet.</p>}
        </div>
      ) : (
        <div>
          <DenseTable label="Active batches" cols={["14%", "22%", "16%", "10%", "18%", "auto"]} className="text-[var(--neu-text)]">
            <thead>
              <tr><th>Batch</th><th>Project</th><th>Stage</th><th>Count</th><th>Survival</th><th><span className="sr-only">Timer</span></th></tr>
            </thead>
            <tbody>
              {(batches ?? []).map((b) => {
                const rate = survivalRate(b.current_estimated_count, b.initial_count ?? 0);
                const stage = b.stage ?? "Yolk_Sac_Absorption";
                const preset = presetById((projects ?? []).find((p) => p.id === b.project_id)?.preset_template_id ?? "");
                const food = preset?.feedingStages.find((s) => s.stage === stage)?.foods[0] ?? "Fry";
                return (
                  <tr key={b.id}>
                    <td className="truncate" title={b.batch_code}>{b.batch_code}</td>
                    <td className="truncate" title={b.project_title}>{b.project_title}</td>
                    <td className="whitespace-nowrap">{b.stage ? label(b.stage) : "—"}</td>
                    <td className="whitespace-nowrap">{b.current_estimated_count}</td>
                    <td className="whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div role="progressbar" aria-label="Survival" aria-valuemin={0} aria-valuemax={100} aria-valuenow={rate} className="neu-inset h-3 w-20 overflow-hidden">
                          <div className="h-full" style={{ width: `${rate}%`, background: "var(--neu-ok)" }} />
                        </div>
                        <span>{rate}%</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap"><Button type="button" size="sm" variant="outline" onClick={() => startTimer(b.id, food, 180, stage)}>Start feeding timer</Button></td>
                  </tr>
                );
              })}
            </tbody>
          </DenseTable>
          {(batches ?? []).length === 0 && <p className="p-2 text-sm text-[var(--neu-text-muted)]">No active batches.</p>}
        </div>
      )}

      {modal === "newProject" && <NewProjectDialog open onClose={closeModal} />}
    </FluidContainer>
  );
}
