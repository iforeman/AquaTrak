import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTankStock } from "../hooks/useTankStock";
import { tanksRepo } from "../lib/repos/tanks";
import { findTank } from "../lib/tankKits";
import { resolveFiltrationMultiplier } from "../lib/filtration";
import { LIVE_MULTIPLIER_HELP } from "../lib/filterEquipment";
import { InfoTip } from "../components/ui/infoTip";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { LevelBadge } from "../components/ui/levelBadge";
import { readingsRepo } from "../lib/repos/readings";
import { careRepo } from "../lib/repos/care";
import { equipmentRepo } from "../lib/repos/equipment";
import { suppliesRepo } from "../lib/repos/supplies";
import { plantStockRepo } from "../lib/repos/plantStock";
import { plantCatalog } from "../lib/catalog";
import { filterByRange, averages } from "../lib/readingRange";
import { tankInsights } from "../lib/insights";
import { assessReading } from "../lib/waterGuide";
import { freeAmmonia, nh3Level, NH3_LABEL } from "../lib/ammonia";
import { dueStatus } from "../lib/equipmentDue";
import { supplyStatus } from "../lib/supplies";
import { useUnits } from "../hooks/useUnits";
import { formatVolume } from "../lib/units";
import TankView from "../components/TankView";
import { StockingCard, TempWeekCard, WaterParamsCard } from "../components/OverviewSide";
import { Callout, TankStage, zoneStock } from "../components/TankStage";
import { OtherTanks } from "../components/OtherTanks";
import { NeuDial } from "../components/NeuDial";
import WaterTrends, { PeriodAverages } from "../components/WaterTrends";
import type { ReadingRange } from "../lib/readingRange";
import WaterAlerts from "../components/WaterAlerts";
import WaterFitChart from "../components/WaterFitChart";
import { Co2EstimatorView } from "../components/Co2Estimator";
import { co2FromPhKh } from "../lib/co2";
import { useTanks } from "../hooks/useTanks";
import { DeleteTankDialog } from "../components/DeleteTankDialog";
import { FluidContainer, PageHeader } from "../components/ui/page";

export const TankDashboard = () => {
  const { id: tankId } = useParams<{ id: string }>();
  const { volume } = useUnits();
  const { data: stockData, isLoading, isError, error } = useTankStock(tankId || "");
  const { data: tanks } = useTanks();
  const thisTank = tanks?.find((t) => t.id === tankId) ?? null;
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [trendRange, setTrendRange] = useState<ReadingRange>("all");

  const { data: filtration } = useQuery({
    queryKey: ["filtration", tankId],
    queryFn: async () => {
      const t = await tanksRepo.get(tankId || "");
      if (!t) return null;
      const kit = await findTank(t.tank_kit_id);
      const cfg = await tanksRepo.getFiltration(t.id);
      const litres = kit?.litres ?? t.vol_total_litres ?? 0;
      return { litres, multiplier: resolveFiltrationMultiplier(litres, cfg), setupDate: t.setup_date, lengthCm: kit?.width_cm ?? null };
    },
    enabled: Boolean(tankId),
  });

  const { data: opsData } = useQuery({
    queryKey: ["tank-ops", tankId],
    queryFn: async () => {
      const [readings, careTasks, equipment, supplies, plantStock] =
        await Promise.all([
          readingsRepo.listByTank(tankId || ""),
          careRepo.listByTank(tankId || ""),
          equipmentRepo.listByTank(tankId || ""),
          suppliesRepo.listPantry(),
          plantStockRepo.listByTank(tankId || ""),
        ]);
      const plantCatalogByName = new Map((await plantCatalog()).map((p) => [p.name, p]));
      const plantSpecies = plantStock.map((row) => {
        const p = plantCatalogByName.get(row.plant_id);
        return p
          ? { name: p.name, phMin: p.phMin ?? null, phMax: p.phMax ?? null, tempMinC: p.tempMinC ?? null, tempMaxC: p.tempMaxC ?? null }
          : { name: row.plant_id, phMin: null, phMax: null, tempMinC: null, tempMaxC: null };
      });
      return { readings, careTasks, equipment, supplies, plantSpecies };
    },
    enabled: Boolean(tankId),
  });

  const { data: kit } = useQuery({
    queryKey: ["tank-kit", tankId],
    queryFn: async () => {
      const t = await tanksRepo.get(tankId || "");
      if (!t) return null;
      return findTank(t.tank_kit_id);
    },
    enabled: Boolean(tankId),
  });

  if (isLoading) {
    return <FluidContainer>Loading...</FluidContainer>;
  }

  if (isError || !stockData) {
    return (
      <FluidContainer>
        <PageHeader level={2} title="Tank Dashboard" />
        <p className="neu-pressed p-3 text-[var(--neu-bad)]">Error loading tank data: {(error as Error)?.message}</p>
      </FluidContainer>
    );
  }

  const { items, base, max, current, ratio, status } = stockData;

  const insights = opsData
    ? tankInsights({
        loaded: stockData,
        readings: opsData.readings,
        careTasks: opsData.careTasks,
        equipment: opsData.equipment,
        supplies: opsData.supplies,
        tank: filtration ? { setupDate: filtration.setupDate, lengthCm: filtration.lengthCm } : undefined,
        now: new Date(),
      })
    : null;

  type Alert = { priority: number; rag: "info" | "warn" | "bad"; text: string };
  const alerts: Alert[] = insights
    ? [
        ...insights.engine.map((e): Alert => ({
          priority: e.priority,
          rag: "info",
          text: e.text,
        })),
        ...insights.ops.map((o): Alert => ({
          priority: o.level === "bad" ? 100 : 50,
          rag: o.level,
          text: o.text,
        })),
      ].sort((a, b) => b.priority - a.priority)
    : [];

  const progressWidth = Math.min(100, ratio * 100);
  const zoneBalance = insights?.zoneBalance;
  const zones = zoneStock(stockData.stock);

  const latestReading = opsData?.readings[0];
  const waterSpecies = stockData?.stock.map((s) => s.fish) ?? [];
  const waterAssessments = opsData
    ? assessReading(latestReading ?? {}, waterSpecies)
    : [];

  const nh3 = latestReading
    ? freeAmmonia(latestReading.ammonia, latestReading.ph, latestReading.temperature)
    : null;
  const nh3LevelName = nh3 == null ? null : nh3Level(nh3);
  const nh3Color =
    nh3LevelName == null
      ? ""
      : nh3LevelName === "ok"
        ? "text-[var(--neu-ok)]"
        : nh3LevelName === "toxic" || nh3LevelName === "deadly"
          ? "text-[var(--neu-bad)]"
          : "text-[var(--neu-warn)]";

  const equipment = opsData?.equipment ?? [];
  const equipmentOverdue = equipment.filter((e) => dueStatus(e, new Date()).overdue).length;

  const supplies = opsData?.supplies ?? [];
  const suppliesExpired = supplies.filter((s) => supplyStatus(s, new Date()) === "expired").length;

  const statusTone =
    status === "overstocked"
      ? { text: "text-[var(--neu-bad)]", dot: "var(--neu-bad)" }
      : status === "fully"
      ? { text: "text-[var(--neu-warn)]", dot: "var(--neu-warn)" }
      : status === "ok"
      ? { text: "text-[var(--neu-ok)]", dot: "var(--neu-ok)" }
      : { text: "text-[var(--neu-accent-ink)]", dot: "var(--neu-accent)" };
  const dialTone: "ok" | "warn" | "bad" = status === "overstocked" ? "bad" : "ok";

  const fitSpecies = [
    ...stockData.stock.map((s) => ({
      name: s.fish.name,
      phMin: s.fish.phMin,
      phMax: s.fish.phMax,
      tempMinC: s.fish.tempMinC,
      tempMaxC: s.fish.tempMaxC,
    })),
    ...(opsData?.plantSpecies ?? []),
  ];
  const fitLatest = latestReading
    ? { ph: latestReading.ph, temperature: latestReading.temperature }
    : null;
  const fitAverage: { ph: number | null; temperature: number | null } | null = opsData
    ? ((): { ph: number | null; temperature: number | null } => {
        const in30 = filterByRange(opsData.readings, "month", new Date());
        const avg = averages(in30, ["ph", "temperature"]);
        return { ph: avg.ph ?? null, temperature: avg.temperature ?? null };
      })()
    : null;

  return (
    <FluidContainer className="[&_[data-slot=card]]:[--card-spacing:--spacing(3)]">
      <PageHeader
        level={2}
        title="Overview"
        actions={
          <>
            <Link to={`/tank/${tankId}/fix`}>
              <Button variant="outline" size="sm">Something's wrong? Fix my tank</Button>
            </Link>
            <Link to={`/tank/${tankId}/scape`}>
              <Button variant="outline" size="sm">Aquascape</Button>
            </Link>
            <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)} disabled={!thisTank}>
              Delete aquarium
            </Button>
          </>
        }
      />
      <DeleteTankDialog tank={thisTank} open={deleteOpen} onOpenChange={setDeleteOpen} />

      <div className="grid grid-cols-1 gap-3 items-start xl:grid-cols-[minmax(0,1fr)_330px]">
      <Card>
        <CardHeader>
          <CardTitle>Tank Layout</CardTitle>
        </CardHeader>
        <CardContent>
          <TankStage
            left={
              <>
                <Callout
                  title="Bioload"
                  badge={`${Math.round(ratio * 100)} %`}
                  tone={status === "overstocked" ? "bad" : status === "fully" ? "warn" : "ok"}
                >
                  Current bioload: {Math.round(current)} / {Math.round(max)}
                </Callout>
                {alerts
                  .filter((a) => a.rag !== "info")
                  .slice(0, 2)
                  .map((a, i) => (
                    <Callout key={i} title="Alert" badge={a.rag === "bad" ? "Act" : "Check"} tone={a.rag === "bad" ? "bad" : "warn"}>
                      {a.text}
                    </Callout>
                  ))}
              </>
            }
            centre={
              kit && (
                <TankView
                  tank={{ width_cm: kit.width_cm, height_cm: kit.height_cm }}
                  stock={stockData.stock.map((s) => ({
                    species: s.species,
                    qty: s.qty,
                    swimZone: s.fish?.swimZone,
                    maxSizeCm: s.fish?.maxSizeCm,
                  }))}
                />
              )
            }
            right={
              zoneBalance &&
              ([
                ["Top zone", zones.top],
                ["Mid zone", zones.mid],
                ["Bottom zone", zones.bottom],
              ] as const).map(([title, species]) => (
                <Callout key={title} title={title} badge={zoneBalance.rank} tone={zoneBalance.rag === "good" ? "ok" : "warn"}>
                  {species.map((s) => `${s.species} ×${s.qty}`).join(" · ") || "Empty"}
                </Callout>
              ))
            }
          />
          {(tanks?.length ?? 0) > 1 && (
            <div className="mt-4 border-t border-[var(--neu-line)] pt-4">
              <OtherTanks tanks={tanks ?? []} currentId={tankId} />
            </div>
          )}
        </CardContent>
      </Card>
        <div className="grid gap-3">
          <WaterParamsCard reading={latestReading} assessments={waterAssessments} />
          <TempWeekCard readings={opsData?.readings ?? []} />
          <StockingCard
            ratio={ratio}
            current={current}
            max={max}
            stock={stockData.stock}
            bottleneck={insights?.bottleneck.text}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 items-start">
      <Card>
        <CardHeader>
          <CardTitle>Stock Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row items-center gap-4">
            <NeuDial value={Math.round(ratio * 100)} label="Bioload" tone={dialTone} size={160} className="shrink-0" />
            <div className="flex-1 w-full min-w-0">
              <div className="flex justify-center mb-3">
                <span className={`neu-chip ${statusTone.text}`}>
                  <span aria-hidden className="size-2 rounded-full" style={{ background: statusTone.dot }} />
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </span>
              </div>
              <div className="neu-pressed h-4 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--neu-accent)] rounded-full"
                  style={{ width: `${progressWidth}%` }}
                ></div>
              </div>
              <p className="text-sm mt-2 text-center text-[var(--neu-text-muted)]">Current bioload: {Math.round(current)} / {Math.round(max)}</p>
            </div>
          </div>

          <div className="mt-3 text-sm text-[var(--neu-text-muted)]">
            <p className="font-medium">Bottleneck:</p>
            {insights ? (
              <p>
                <span className="font-medium">{insights.bottleneck.factor}</span>
                {" — "}
                {insights.bottleneck.text}
              </p>
            ) : (
              <p className="italic">Computing…</p>
            )}
          </div>
        </CardContent>
      </Card>
        <Card>
          <CardHeader>
            <CardTitle>Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            {alerts.length === 0 ? (
              <p className="text-[var(--neu-text-muted)]">No alerts — tank looks healthy.</p>
            ) : (
              <ul className="space-y-1.5 list-none">
                {alerts.map((a, i) => (
                  <li
                    key={i}
                    className={`neu-chip w-full justify-start px-3 py-1.5 ${
                      a.rag === "bad"
                        ? "text-[var(--neu-bad)]"
                        : a.rag === "warn"
                        ? "text-[var(--neu-warn)]"
                        : "text-[var(--neu-accent-ink)]"
                    }`}
                  >
                    <span
                      aria-hidden
                      className="size-2 rounded-full shrink-0"
                      style={{
                        background:
                          a.rag === "bad"
                            ? "var(--neu-bad)"
                            : a.rag === "warn"
                            ? "var(--neu-warn)"
                            : "var(--neu-accent)",
                      }}
                    />
                    {a.text}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {tankId && (
        <div>
          <WaterTrends tankId={tankId} range={trendRange} onRange={setTrendRange} />
        </div>
      )}

      {/* T163: Period averages, CO2 estimator and Water health in one 3-column block */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 items-start">
        {tankId && <PeriodAverages tankId={tankId} range={trendRange} />}
        {tankId && (
          <Co2EstimatorView
            litres={filtration?.litres ?? 0}
            volumeText={formatVolume(filtration?.litres ?? 0, volume)}
            ppm={co2FromPhKh(latestReading?.ph ?? null, latestReading?.kh ?? null)}
          />
        )}
        <Card>
          <CardHeader>
            <CardTitle>Water health</CardTitle>
          </CardHeader>
          <CardContent>
            {!opsData ? (
              <p className="text-sm text-[var(--neu-text-muted)]">Loading…</p>
            ) : !latestReading ? (
              <p className="text-sm text-[var(--neu-text-muted)]">No water test yet — add one to see a check.</p>
            ) : waterAssessments.length === 0 ? (
              <p className="text-sm text-[var(--neu-text-muted)]">No measured parameters in this reading.</p>
            ) : (
              <ul className="space-y-1 list-none">
                {waterAssessments.map((a, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <LevelBadge level={a.level} />
                    <span className="text-sm text-[var(--neu-text-muted)]">{a.text}</span>
                  </li>
                ))}
              </ul>
            )}
            {nh3 != null && nh3LevelName && (
              <p className={`mt-3 text-sm ${nh3Color}`}>
                Free ammonia (NH3): {nh3} ppm · {NH3_LABEL[nh3LevelName]}
              </p>
            )}
            {latestReading && (
              <div className="mt-3">
                <WaterAlerts reading={latestReading} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* T163: Fish Stock, Tank Info and Equipment in one 3-column block */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 items-start">
        <Card>
          <CardHeader>
            <CardTitle>Fish Stock</CardTitle>
          </CardHeader>
          <CardContent>
            {items.length === 0 ? (
              <p className="text-[var(--neu-text-muted)]">No fish in this tank yet.</p>
            ) : (
              <div className="space-y-1">
                {items.map((item, index) => (
                  <div key={index} className="flex justify-between items-center gap-2 border-b border-[var(--neu-shadow)] pb-1">
                    <div>
                      <span className="font-bold text-[var(--neu-text)]">{item.fish.name}</span>
                      <span className="text-sm text-[var(--neu-text-muted)] ml-2">({item.stock.qty} {item.isJuvenile ? 'juvenile' : 'adult'})</span>
                    </div>
                    <span className="text-sm text-[var(--neu-text)]">
                      {item.fish.juvenileBioPoints && item.isJuvenile 
                        ? `${item.fish.juvenileBioPoints} biopoints` 
                        : `${item.fish.bioPoints} biopoints`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Tank Info</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              <div className="neu-raised p-3">
                <p className="text-sm text-[var(--neu-text-muted)]">Base Bioload</p>
                <p className="font-bold text-[var(--neu-text)]">{Math.round(base)}</p>
              </div>
              <div className="neu-raised p-3">
                <p className="text-sm text-[var(--neu-text-muted)]">Max Bioload</p>
                <p className="font-bold text-[var(--neu-text)]">{Math.round(max)}</p>
              </div>
              <div className="neu-raised p-3">
                <p className="text-sm text-[var(--neu-text-muted)]">Current Bioload</p>
                <p className="font-bold text-[var(--neu-text)]">{Math.round(current)}/{Math.round(max)}</p>
              </div>
              <div className="neu-raised p-3">
                <p className="text-sm text-[var(--neu-text-muted)]">Ratio</p>
                <p className="font-bold text-[var(--neu-text)]">{ratio.toFixed(2)}</p>
              </div>
            </div>
            {(stockData.unknownCount ?? 0) > 0 && (
              <p className="mt-2 text-sm text-[var(--neu-text-muted)]">
                {stockData.unknownCount} species with unknown bioload not counted
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Equipment</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-[var(--neu-text-muted)]">Service & cost log</p>
                <p className="text-2xl font-bold text-[var(--neu-text)]">
                  {equipment.length} {equipment.length === 1 ? "item" : "items"}
                </p>
                {equipmentOverdue > 0 && (
                  <p className="text-sm text-[var(--neu-warn)]">
                    {equipmentOverdue} {equipmentOverdue === 1 ? "item is" : "items are"} overdue for service
                  </p>
                )}
                <p className="text-sm text-[var(--neu-text-muted)]">Live multiplier <InfoTip text={LIVE_MULTIPLIER_HELP} label="Live multiplier:" /> ×{(filtration?.multiplier ?? 1).toFixed(2)}</p>
              </div>
              <Link to={`/tank/${tankId}/equipment`}>
                <Button variant="outline">Manage equipment</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* T163: Swim Zone Balance, Care Estimate, Cleanup Crew and Pantry in one 4-column block */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4 items-start">
        {insights?.zoneBalance && (
          <Card>
            <CardHeader>
              <CardTitle>Swim Zone Balance</CardTitle>
            </CardHeader>
            <CardContent>
              <span
                className={`neu-chip ${
                  insights.zoneBalance.rag === "good"
                    ? "text-[var(--neu-ok)]"
                    : "text-[var(--neu-warn)]"
                }`}
              >
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ background: insights.zoneBalance.rag === "good" ? "var(--neu-ok)" : "var(--neu-warn)" }}
                />
                {insights.zoneBalance.rank}
              </span>
              <p className="text-sm mt-2 text-[var(--neu-text-muted)]">{insights.zoneBalance.text}</p>
            </CardContent>
          </Card>
        )}
        {insights?.careEstimate && (
          <Card>
            <CardHeader>
              <CardTitle>Care Estimate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-3">
                <div className="neu-raised p-3">
                  <p className="text-sm text-[var(--neu-text-muted)]">Recommended frequency</p>
                  <p className="font-bold text-[var(--neu-text)]">{insights.careEstimate.frequency}</p>
                </div>
                <div className="neu-raised p-3">
                  <p className="text-sm text-[var(--neu-text-muted)]">Care level</p>
                  <p className="font-bold text-[var(--neu-text)]">{insights.careEstimate.careLevel}</p>
                </div>
              </div>
              <p className="text-sm mt-2 text-[var(--neu-text-muted)]">{insights.careEstimate.explanation}</p>
            </CardContent>
          </Card>
        )}
        {insights && (
          <Card>
            <CardHeader>
              <CardTitle>Cleanup Crew</CardTitle>
            </CardHeader>
            <CardContent>
              <span
                className={`neu-chip ${
                  insights.cleanupCrew.rag === "green"
                    ? "text-[var(--neu-ok)]"
                    : insights.cleanupCrew.rag === "amber"
                    ? "text-[var(--neu-warn)]"
                    : "text-[var(--neu-bad)]"
                }`}
              >
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{
                    background:
                      insights.cleanupCrew.rag === "green"
                        ? "var(--neu-ok)"
                        : insights.cleanupCrew.rag === "amber"
                        ? "var(--neu-warn)"
                        : "var(--neu-bad)",
                  }}
                />
                {insights.cleanupCrew.rank}
              </span>
              <p className="text-sm mt-2 text-[var(--neu-text-muted)]">{insights.cleanupCrew.explanation}</p>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Pantry</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-[var(--neu-text-muted)]">Food, treatments & test kits</p>
                <p className="text-2xl font-bold text-[var(--neu-text)]">
                  {supplies.length} {supplies.length === 1 ? "item" : "items"}
                </p>
                {suppliesExpired > 0 && (
                  <p className="text-sm text-[var(--neu-bad)]">
                    {suppliesExpired} {suppliesExpired === 1 ? "item has" : "items have"} expired
                  </p>
                )}
              </div>
              <Link to={`/tank/${tankId}/pantry`}>
                <Button variant="outline">Open the Pantry</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Water fit</CardTitle>
        </CardHeader>
        <CardContent>
          {!opsData ? (
            <p className="text-sm text-[var(--neu-text-muted)]">Loading…</p>
          ) : fitSpecies.length === 0 ? (
            <p className="text-sm text-[var(--neu-text-muted)]">
              No stocked fish or plants to plot your water against.
            </p>
          ) : (
            <WaterFitChart species={fitSpecies} latest={fitLatest} average={fitAverage} />
          )}
        </CardContent>
      </Card>
    </FluidContainer>
  );
};