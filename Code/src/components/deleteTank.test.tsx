import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { makeTestDb } from "../lib/testdb";
import { setDbForTests, getDb, __resetDb } from "../lib/db";
import { tanksRepo, deleteTank } from "../lib/repos/tanks";
import { getDefaultTankId, setDefaultTankId } from "../lib/defaultTank";
import { nameMatches } from "./DeleteTankDialog";
import RecordToolbar from "./RecordToolbar";
import sampleSql from "../../scripts/seed/sample.sql?raw";
import myTanksSrc from "../screens/MyTanks.tsx?raw";
import dashboardSrc from "../screens/TankDashboard.tsx?raw";
import editTankSrc from "../screens/EditTank.tsx?raw";

beforeAll(async () => {
  setDbForTests(makeTestDb());
  const db = await getDb();
  for (const line of sampleSql.split("\n")) {
    const s = line.trim();
    if (s && !s.startsWith("--")) await db.execute(s, []);
  }
});
afterAll(() => __resetDb());

describe("nameMatches", () => {
  it("needs the aquarium's name, trimmed", () => {
    expect(nameMatches("Nano", "Nano")).toBe(true);
    expect(nameMatches("  Nano ", "Nano")).toBe(true);
    expect(nameMatches("nano", "Nano")).toBe(false);
    expect(nameMatches("", "Nano")).toBe(false);
    expect(nameMatches("   ", "   ")).toBe(false);
  });
});

describe("deleteTank", () => {
  it("removes the aquarium and clears the startup default that pointed at it", async () => {
    expect(await tanksRepo.get("seed-nano-60")).not.toBeNull();
    await setDefaultTankId("seed-nano-60");
    await deleteTank("seed-nano-60");
    expect(await tanksRepo.get("seed-nano-60")).toBeNull();
    expect(await getDefaultTankId()).toBeNull();
    expect((await tanksRepo.list()).some((t) => t.id === "seed-nano-60")).toBe(false);
  });

  it("leaves another aquarium's default alone", async () => {
    await setDefaultTankId("seed-amazon-240");
    await deleteTank("seed-breeder-300");
    expect(await getDefaultTankId()).toBe("seed-amazon-240");
  });
});

describe("where Delete lives", () => {
  const noOp = () => {};
  const toolbar = (hasSelection: boolean) =>
    renderToStaticMarkup(
      <RecordToolbar
        onFirst={noOp} onPrev={noOp} onNext={noOp} onLast={noOp} onScan={noOp}
        onOpen={noOp} onEdit={noOp} onSetDefault={noOp} onDelete={noOp} onSearch={noOp}
        isDefault={false} hasSelection={hasSelection} search=""
      />,
    );
  const deleteTag = (html: string) => html.match(/<button[^>]*aria-label="Delete tank"[^>]*>/)?.[0] ?? "";

  it("the Aquariums toolbar has a Delete tank button, off until a tank is selected", () => {
    expect(deleteTag(toolbar(false))).toContain("disabled");
    expect(deleteTag(toolbar(true))).not.toContain("disabled");
  });

  it("the Aquariums page opens the dialog for the selected tank", () => {
    expect(myTanksSrc).toContain("onDelete={() => setDeleteOpen(true)}");
    expect(myTanksSrc).toContain("<DeleteTankDialog");
  });

  it("the aquarium's Overview and Edit tank both open the same dialog", () => {
    expect(dashboardSrc).toContain("<DeleteTankDialog");
    expect(dashboardSrc).toContain("Delete aquarium");
    expect(editTankSrc).toContain("<DeleteTankDialog");
  });
});
