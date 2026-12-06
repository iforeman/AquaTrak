import type { ReactNode } from "react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Printer } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { useTanks } from "../../hooks/useTanks";
import { useBreedingProject } from "../../hooks/useBreeding";
import { breedingRepo } from "../../lib/repos/breeding";
import { readingsRepo } from "../../lib/repos/readings";
import { BAP_STATUSES, label, type BapSubmission, type ProjectDetail } from "../../lib/breeding";
import { settingsRepo } from "../../lib/repos/settings";
import { aquadexIndex } from "../../lib/aquadex/catalog";
import { showMessage } from "../../lib/confirm";
import { bapForm, financialReport, fryReport, geneticsReport, spawningSummary } from "../../lib/breedingReports";
import { formatMoney, localIsoDate, useMoney } from "../../lib/money";

const TITLES: Record<string, string> = {
  spawning: "Spawning & Trigger Summary",
  survival: "Fry Survival & Growth",
  genetics: "Genetic & Culling Log",
  finance: "Financial & Resource Breakdown",
  bap: "Aquarium Club BAP Submission — Breeders Award Program",
};
const dash = (v: unknown) => (v == null || v === "" ? "—" : String(v));

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="neu-raised grid gap-2 p-4">
    <h2 className="font-medium text-[var(--neu-text)]">{title}</h2>
    {children}
  </section>
);
const Figure = ({ name, text, value }: { name: string; text: string; value: string }) => (
  <p className="text-sm text-[var(--neu-text)]">
    <span className="text-[var(--neu-text-muted)]">{text}: </span><strong data-figure={name}>{value}</strong>
  </p>
);
function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  if (rows.length === 0) return <p className="text-xs text-[var(--neu-text-muted)]">Nothing recorded yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm text-[var(--neu-text)]">
        <thead><tr>{head.map((h) => <th key={h} className="pr-3 text-xs font-medium text-[var(--neu-text-muted)]">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="pr-3 py-0.5">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Spawning({ d }: { d: ProjectDetail }) {
  const r = spawningSummary(d);
  return (
    <>
      <Section title="Trigger frequency">
        {Object.keys(r.triggerCounts).length === 0 ? <p className="text-xs text-[var(--neu-text-muted)]">No triggers recorded.</p> : (
          <ul className="text-sm text-[var(--neu-text)]">
            {Object.entries(r.triggerCounts).sort((a, b) => b[1] - a[1]).map(([t, n]) => <li key={t}>{label(t)}: {n}</li>)}
          </ul>
        )}
      </Section>
      <Section title="Spawns">
        <Figure name="avg-incubation" text="Average incubation (days)" value={dash(r.avgIncubationDays)} />
        <Figure name="avg-recovery" text="Average parent recovery (days)" value={dash(r.avgParentRecoveryDays)} />
        <Table
          head={["Date", "Triggers", "Temp / pH / TDS", "Intervention", "Eggs", "Hatch", "Free-swimming", "Incubation days", "Recovery days", "Recovery notes"]}
          rows={r.spawns.map((s) => [
            s.date, s.triggers.map(label).join(", ") || "—", `${dash(s.temp_c)} / ${dash(s.ph)} / ${dash(s.tds)}`,
            label(s.intervention), dash(s.eggs), dash(s.hatch_date), dash(s.free_swimming_date), dash(s.incubation_days),
            dash(s.parent_recovery_days), dash(s.parent_recovery_notes),
          ])} />
      </Section>
    </>
  );
}

function Survival({ d, readings }: { d: ProjectDetail; readings: Parameters<typeof fryReport>[1] }) {
  const batches = fryReport(d, readings);
  if (batches.length === 0) return <p className="text-sm text-[var(--neu-text-muted)]">No batches yet.</p>;
  return (
    <>
      {batches.map((b) => (
        <Section key={b.batch_code} title={`Batch ${b.batch_code}`}>
          <Figure name="survival" text={`Survival (${b.current} of ${b.initial})`} value={`${b.survival}%`} />
          <div role="progressbar" aria-label="Survival" aria-valuemin={0} aria-valuemax={100} aria-valuenow={b.survival} className="neu-inset h-2">
            <div className="h-2" style={{ width: `${b.survival}%`, background: "var(--neu-ok)" }} />
          </div>
          <h3 className="text-sm font-medium text-[var(--neu-text)]">Attrition milestones</h3>
          <Table head={["Date", "Event", "Remaining"]} rows={b.milestones.map((m) => [m.date, label(m.label), m.remaining])} />
          {b.milestones.length > 1 && (
            <div className="h-40" aria-label="Remaining over time">
              <ResponsiveContainer>
                <LineChart data={b.milestones}>
                  <CartesianGrid stroke="var(--neu-text-muted)" strokeOpacity={0.3} />
                  <XAxis dataKey="date" stroke="var(--neu-text-muted)" fontSize={11} />
                  <YAxis stroke="var(--neu-text-muted)" fontSize={11} />
                  <Tooltip />
                  <Line type="stepAfter" dataKey="remaining" stroke="var(--neu-accent-ink)" dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <h3 className="text-sm font-medium text-[var(--neu-text)]">Feeding efficiency</h3>
          <Table head={["Stage", "Start", "Days in stage", "Feedings / day", "Foods", "Weaning"]}
            rows={b.stages.map((s) => [label(s.stage), s.start, dash(s.days), dash(s.feedings_per_day), s.foods.join(", ") || "—", label(s.weaning ?? "—")])} />
          <h3 className="text-sm font-medium text-[var(--neu-text)]">Growth</h3>
          <Table head={["Date", "Average length (mm)", "Count estimate", "mm / week"]}
            rows={b.growth.map((g) => [g.date, dash(g.avg_length_mm), dash(g.count_estimate), dash(g.mm_per_week)])} />
          <h3 className="text-sm font-medium text-[var(--neu-text)]">Losses and water quality</h3>
          <Table head={["Date", "Lost", "Cause", "Ammonia", "Nitrite", "Nitrate", "Temp"]}
            rows={b.losses.map((l) => [l.date, l.count_lost, l.cause, dash(l.ammonia), dash(l.nitrite), dash(l.nitrate), dash(l.temperature)])} />
        </Section>
      ))}
    </>
  );
}

function Genetics({ d }: { d: ProjectDetail }) {
  const r = geneticsReport(d);
  return (
    <>
      <Section title="Lineage">
        <p className="text-sm text-[var(--neu-text)]">{r.lineage.join(" → ")}</p>
        <Table head={["Role", "Fish", "From batch", "Genetics notes"]}
          rows={r.parents.map((p) => [p.role, p.fish_id, dash(p.from_batch_code), dash((p as { genetics_notes?: string | null }).genetics_notes)])} />
      </Section>
      <Section title="Trait distribution">
        <Table head={["Trait", "Fish"]} rows={Object.entries(r.traits).map(([t, n]) => [t, n])} />
      </Section>
      <Section title="Culls by action">
        <Table head={["Action", "Fish"]} rows={Object.entries(r.byAction).map(([a, n]) => [label(a), n])} />
        <Figure name="deformity-rate" text={`Deformity rate (${r.deformity.deformed} of ${r.deformity.total})`} value={`${r.deformity.rate}%`} />
      </Section>
    </>
  );
}

function Finance({ d, money, litres }: {
  d: ProjectDetail; money: { kind: string; unit_price: number; quantity: number; label?: string; date_iso?: string }[];
  litres: { primary: number | null; growout: number | null };
}) {
  const { currency } = useMoney();
  const f = (n: number) => formatMoney(n, currency);
  const r = financialReport(d, money, litres, localIsoDate());
  return (
    <>
      <Section title="Summary">
        <Figure name="expenses" text="Expenses" value={f(r.expenses)} />
        <Figure name="cash" text="Cash revenue" value={f(r.cashRevenue)} />
        <Figure name="store-credit" text="Store credit" value={f(r.storeCredit)} />
        <Figure name="net" text="Net" value={f(r.net)} />
        <Figure name="fry-per-100-litre-days" text="Fry per 100 litre-days" value={String(r.fryPer100LitreDays)} />
        <p className="text-xs text-[var(--neu-text-muted)]">{r.fryProduced} fry over {r.days} days in {litres.primary ?? 0} + {litres.growout ?? 0} litres; {r.traded} traded.</p>
      </Section>
      <Section title="Expense entries">
        <Table head={["Date", "Item", "Price", "Quantity", "Total"]}
          rows={money.filter((e) => e.kind === "expense").map((e) => [dash(e.date_iso), dash(e.label), f(e.unit_price), e.quantity, f(e.unit_price * e.quantity)])} />
      </Section>
    </>
  );
}

function Bap({ d, bap, club }: { d: ProjectDetail; bap: BapSubmission | undefined; club: [string, string, string] }) {
  const qc = useQueryClient();
  const { data: index } = useQuery({ queryKey: ["aquadex-index"], queryFn: aquadexIndex, retry: false });
  const f = bapForm(d, bap ?? {}, localIsoDate());
  const sci = (index ?? []).find((e) => e.slug === d.project.species_slug)?.scientificName || null;
  const [v, setV] = useState({
    club_name: bap?.club_name ?? club[0], member_name: bap?.member_name ?? club[1], member_number: bap?.member_number ?? club[2],
    class_category: bap?.class_category ?? "", points_claimed: bap?.points_claimed == null ? "" : String(bap.points_claimed),
    spawn_date: f.spawn_date ?? "", fry_count: String(f.fry_count), fry_age_days: f.fry_age_days == null ? "" : String(f.fry_age_days),
    witness_name: bap?.witness_name ?? "", witness_date: bap?.witness_date ?? "", submitted_date: bap?.submitted_date ?? "",
    status: bap?.status ?? "Draft", notes: bap?.notes ?? "",
  });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((o) => ({ ...o, [k]: e.target.value }));
  const num = (s: string) => (s.trim() === "" ? null : Number(s));
  const save = async () => {
    try {
      await breedingRepo.saveBap(d.project.id, {
        club_name: v.club_name, member_name: v.member_name, member_number: v.member_number, class_category: v.class_category || null,
        points_claimed: num(v.points_claimed), fry_count_60d: num(v.fry_count), fry_age_days: num(v.fry_age_days),
        witness_name: v.witness_name || null, witness_date: v.witness_date || null, submitted_date: v.submitted_date || null,
        status: v.status as BapSubmission["status"], notes: v.notes || null,
      });
      await settingsRepo.set("bap:club", v.club_name);
      await settingsRepo.set("bap:member_name", v.member_name);
      await settingsRepo.set("bap:member_number", v.member_number);
      await qc.invalidateQueries({ queryKey: ["breeding-projects", d.project.id, "bap"] });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : String(e));
    }
  };
  const facts: [string, string][] = [
    ["Species", f.species], ["Scientific name", sci ?? ""], ["Breeding type", label(f.breedingType)], ["Spawning method", label(f.spawning_method ?? "—")],
    ["Generation", label(f.generation)], ["Substrate", dash(f.substrate)],
    ["Water at spawning", `Temp ${dash(f.water.temp_c)} °C, pH ${dash(f.water.ph)}, GH ${dash(f.water.gh)}, KH ${dash(f.water.kh)}, TDS ${dash(f.water.tds)}`],
    ["Foods", f.foods.join(", ") || "—"], ["Hatch date", dash(f.hatch_date)], ["Fry age (days)", dash(f.fry_age_days)],
  ];
  const field = (id: string, text: string, k: keyof typeof v, type = "text") => (
    <div className="grid gap-1">
      <Label htmlFor={`bap-${id}`}>{text}</Label>
      <Input id={`bap-${id}`} type={type} value={v[k]} onChange={set(k)}
        className="print:border-0 print:border-b print:shadow-none print:bg-transparent" />
    </div>
  );
  return (
    <form aria-label="BAP submission" className="neu-raised grid gap-4 p-4 print:break-inside-avoid" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <dl className="grid gap-1 text-sm text-[var(--neu-text)] sm:grid-cols-2">
        {facts.filter(([k, x]) => x || k !== "Scientific name").map(([k, x]) => (
          <div key={k}><dt className="inline text-[var(--neu-text-muted)]">{k}: </dt><dd className="inline">{x}</dd></div>
        ))}
      </dl>
      <div className="grid gap-3 sm:grid-cols-2">
        {field("club", "Club", "club_name")}
        {field("member-name", "Member name", "member_name")}
        {field("member-number", "Member number", "member_number")}
        {field("class", "Class", "class_category")}
        {field("points", "Points claimed", "points_claimed", "number")}
        {field("spawn-date", "Spawn date", "spawn_date", "date")}
        {field("fry-count", "Fry count", "fry_count", "number")}
        {field("fry-age", "Fry age (days)", "fry_age_days", "number")}
        {field("witness", "Witness", "witness_name")}
        {field("witness-date", "Witness date", "witness_date", "date")}
        {field("submitted", "Submitted", "submitted_date", "date")}
        <div className="grid gap-1">
          <Label htmlFor="bap-status">Status</Label>
          <select id="bap-status" className="neu-inset print:border-b" value={v.status} onChange={set("status")}>
            {BAP_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      {field("notes", "Notes", "notes")}
      <div className="flex gap-2 print:hidden"><Button type="submit">Save</Button></div>
    </form>
  );
}

export default function ProjectReport() {
  const { id = "", kind = "" } = useParams();
  const { data: detail, isLoading } = useBreedingProject(id);
  const { data: tanks } = useTanks();
  const known = kind in TITLES;
  const { data: money } = useQuery({
    queryKey: ["breeding-projects", id, "money"], queryFn: () => breedingRepo.getProjectMoney(id), enabled: !!id && known,
  });
  const { data: bap, isFetched: bapReady } = useQuery({
    queryKey: ["breeding-projects", id, "bap"], queryFn: () => breedingRepo.getBap(id), enabled: !!id && kind === "bap",
  });
  const { data: club } = useQuery({
    queryKey: ["settings", "bap-club"], enabled: kind === "bap", staleTime: Infinity,
    queryFn: async (): Promise<[string, string, string]> => [
      await settingsRepo.get("bap:club", ""), await settingsRepo.get("bap:member_name", ""), await settingsRepo.get("bap:member_number", ""),
    ],
  });
  const tankId = detail ? detail.project.growout_tank_id ?? detail.project.primary_tank_id : "";
  const { data: readings } = useQuery({
    queryKey: ["readings", "tank", tankId], queryFn: () => readingsRepo.listByTank(tankId), enabled: !!tankId && kind === "survival",
  });

  if (isLoading) return <p className="p-4 text-[var(--neu-text-muted)]">Loading…</p>;
  const back = (text: string) => <Link to={`/breeding/${id}`} className="text-xs text-[var(--neu-text-muted)] underline">{text}</Link>;
  if (!detail) return <p className="p-4 text-[var(--neu-text)]">Project not found. <Link to="/breeding" className="underline">Back to breeding</Link></p>;
  if (!known) return <p className="p-4 text-[var(--neu-text)]">No such report. {back("Back to the project")}</p>;

  const p = detail.project;
  const tankName = (t: string) => (tanks ?? []).find((x) => x.id === t)?.name ?? t;
  const tankNames = [p.primary_tank_id, p.growout_tank_id].filter((t): t is string => !!t).map(tankName).join(", ");
  const litresOf = (t: string | null) => {
    const x = (tanks ?? []).find((y) => y.id === t);
    return x ? x.vol_real_litres ?? x.vol_useful_litres ?? x.vol_total_litres ?? null : null;
  };

  return (
    <div className="grid gap-4 p-4">
      <div>
        {back("← Back to project")}
        <h1 className="text-2xl font-semibold text-[var(--neu-text)]">{TITLES[kind]}</h1>
        <p className="text-sm text-[var(--neu-text-muted)]">{p.title} · {p.species_name} · {tankNames}</p>
        <Button type="button" variant="outline" className="mt-2 print:hidden" onClick={() => window.print()}>
          <Printer size={14} style={{ color: "var(--neu-accent-ink)" }} /> Print
        </Button>
      </div>
      {kind === "bap" && (bapReady && club ? <Bap d={detail} bap={bap} club={club} /> : <p className="text-[var(--neu-text-muted)]">Loading…</p>)}
      {kind === "spawning" && <Spawning d={detail} />}
      {kind === "survival" && <Survival d={detail} readings={readings ?? []} />}
      {kind === "genetics" && <Genetics d={detail} />}
      {kind === "finance" && (
        <Finance d={detail} money={money ?? []} litres={{ primary: litresOf(p.primary_tank_id), growout: litresOf(p.growout_tank_id) }} />
      )}
    </div>
  );
}
