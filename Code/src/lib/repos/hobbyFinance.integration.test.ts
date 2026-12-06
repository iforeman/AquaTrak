import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb, getDb } from "../db";
import { financeRulesRepo, statementImportRepo, categoryBudgetsRepo } from "./spending";
import { contactLogRepo } from "./contactLog";
import { invoicesRepo } from "./invoices";
import { customersRepo } from "./customers";
import { suppliersRepo } from "./suppliers";
import { settingsRepo } from "./settings";
import { lineHash } from "../finance/statements";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

type Row = Record<string, unknown>;
const q = async (sql: string, args: unknown[] = []) => (await getDb()).select<Row[]>(sql, args);
const addCategory = async (name: string): Promise<number> => {
  await (await getDb()).execute("INSERT OR IGNORE INTO expense_categories (name, sort) VALUES ($1, 99)", [name]);
  return Number((await q("SELECT id FROM expense_categories WHERE name = $1", [name]))[0]!.id);
};

describe("migration 0032 (39-help-01 T262.1)", () => {
  it("adds the new tables and columns", async () => {
    const tables = (await q("SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => r.name);
    for (const t of ["finance_rules", "statement_imports", "category_budgets", "contact_notes", "contact_reminders", "invoice_lines"]) {
      expect(tables).toContain(t);
    }
    const entryCols = (await q("PRAGMA table_info(budget_entries)")).map((r) => r.name);
    expect(entryCols).toEqual(expect.arrayContaining(["import_id", "import_hash"]));
    const invCols = (await q("PRAGMA table_info(invoices)")).map((r) => r.name);
    expect(invCols).toEqual(expect.arrayContaining(["discount_pct", "tax_pct", "draft"]));
  });
});

describe("category rules", () => {
  it("adds, lists by priority, updates and removes rules", async () => {
    const food = await addCategory("Fish food");
    const power = await addCategory("Electricity");
    const a = await financeRulesRepo.add({ pattern: "pets at home", category_id: food });
    const b = await financeRulesRepo.add({ pattern: "^EDF", match: "regex", category_id: power, kind: "expense", priority: 5 });
    expect(a).toMatchObject({ pattern: "pets at home", match: "contains", category_id: food, kind: null, priority: 0 });
    expect((await financeRulesRepo.list()).map((r) => r.id)).toEqual([b.id, a.id]);
    const a2 = await financeRulesRepo.update(a.id, { match: "starts", priority: 9 });
    expect(a2).toMatchObject({ match: "starts", priority: 9, pattern: "pets at home" });
    expect((await financeRulesRepo.list())[0]!.id).toBe(a.id);
    await financeRulesRepo.remove(b.id);
    expect(await financeRulesRepo.list()).toHaveLength(1);
  });

  it("refuses an unknown match type", async () => {
    await expect(financeRulesRepo.add({ pattern: "x", match: "fuzzy" as never, category_id: null })).rejects.toThrow();
  });
});

describe("statement import", () => {
  const lines = [
    { date_iso: "2026-11-02", description: "PETS AT HOME LEEDS", amount: -12.5, category_id: null as number | null },
    { date_iso: "2026-11-03", description: "Sold guppies", amount: 20, category_id: null },
    { date_iso: "2026-11-04", description: "Card fee", amount: -1, category_id: null, skip: true },
  ];

  it("books expenses and incomes, skips ticked-off lines, records the import", async () => {
    const food = await addCategory("Fish food");
    lines[0]!.category_id = food;
    const r = await statementImportRepo.commit("nov.csv", lines);
    expect(r).toMatchObject({ added: 2, skipped: 1 });
    const rows = await q("SELECT kind, line, label, unit_price, quantity, date_iso, category_id, import_id, import_hash FROM budget_entries ORDER BY date_iso");
    expect(rows).toEqual([
      { kind: "expense", line: "other", label: "PETS AT HOME LEEDS", unit_price: 12.5, quantity: 1, date_iso: "2026-11-02", category_id: food, import_id: r.import_id, import_hash: lineHash(lines[0]!) },
      { kind: "income", line: "other", label: "Sold guppies", unit_price: 20, quantity: 1, date_iso: "2026-11-03", category_id: null, import_id: r.import_id, import_hash: lineHash(lines[1]!) },
    ]);
    const imports = await statementImportRepo.list();
    expect(imports[0]).toMatchObject({ id: r.import_id, file_name: "nov.csv", rows: 3, added: 2 });
  });

  it("never books the same statement line twice", async () => {
    await statementImportRepo.commit("nov.csv", lines);
    const again = await statementImportRepo.commit("nov-again.csv", lines);
    expect(again).toMatchObject({ added: 0, skipped: 3 });
    expect(await q("SELECT id FROM budget_entries")).toHaveLength(2);
    expect((await statementImportRepo.existingHashes()).has(lineHash(lines[0]!))).toBe(true);
  });

  it("undo removes an import and only its entries", async () => {
    await (await getDb()).execute(
      `INSERT INTO budget_entries (kind, line, label, unit_price, quantity, date_iso, created_at) VALUES ('expense','other','Hand typed',5,1,'2026-11-01','2026-11-01')`,
    );
    const r = await statementImportRepo.commit("nov.csv", lines);
    await statementImportRepo.undo(r.import_id);
    expect((await q("SELECT label FROM budget_entries")).map((x) => x.label)).toEqual(["Hand typed"]);
    expect(await statementImportRepo.list()).toEqual([]);
  });
});

describe("monthly budgets", () => {
  it("sets, changes and clears a category's monthly budget", async () => {
    const food = await addCategory("Fish food");
    await categoryBudgetsRepo.set(food, 30);
    await categoryBudgetsRepo.set(food, 25);
    expect(await categoryBudgetsRepo.list()).toEqual([{ category_id: food, monthly: 25 }]);
    await categoryBudgetsRepo.set(food, null);
    expect(await categoryBudgetsRepo.list()).toEqual([]);
    await expect(categoryBudgetsRepo.set(food, -1)).rejects.toThrow();
  });
});

describe("contact notes and reminders (no sales pipeline)", () => {
  it("keeps a history per customer or supplier, newest first", async () => {
    const c = await customersRepo.add({ name: "Bob's Fish Room" });
    await contactLogRepo.addNote({ party: "customer", party_id: c.id, date_iso: "2026-11-01", kind: "call", text: "Wants 10 guppies" });
    await contactLogRepo.addNote({ party: "customer", party_id: c.id, date_iso: "2026-11-05", kind: "order", text: "Collected" });
    const notes = await contactLogRepo.notes("customer", c.id);
    expect(notes.map((n) => n.text)).toEqual(["Collected", "Wants 10 guppies"]);
    await contactLogRepo.removeNote(notes[0]!.id);
    expect(await contactLogRepo.notes("customer", c.id)).toHaveLength(1);
    await expect(contactLogRepo.addNote({ party: "customer", party_id: c.id, date_iso: "2026-11-05", kind: "deal" as never, text: "x" })).rejects.toThrow();
  });

  it("lists open reminders that are due, with the contact's name, until done", async () => {
    const s = await suppliersRepo.add({ name: "Aqua Shop" });
    const c = await customersRepo.add({ name: "Bob" });
    await contactLogRepo.addReminder({ party: "supplier", party_id: s.id, due_iso: "2026-12-01", text: "Ask about shrimp" });
    const later = await contactLogRepo.addReminder({ party: "customer", party_id: c.id, due_iso: "2026-12-20", text: "Fry ready" });
    const due = await contactLogRepo.due("2026-12-04");
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ party: "supplier", party_id: s.id, name: "Aqua Shop", text: "Ask about shrimp", done_iso: null });
    await contactLogRepo.done(due[0]!.id, "2026-12-04");
    expect(await contactLogRepo.due("2026-12-31")).toEqual([expect.objectContaining({ id: later.id, name: "Bob" })]);
    expect((await contactLogRepo.reminders("supplier", s.id))[0]).toMatchObject({ done_iso: "2026-12-04" });
  });
});

describe("invoice maker", () => {
  it("saves a sale with lines, works out the total and numbers it", async () => {
    await settingsRepo.set("finance.profile", JSON.stringify({ name: "Ian's Fish Room", invoice_prefix: "FR" }));
    const c = await customersRepo.add({ name: "Bob" });
    const inv = await invoicesRepo.saveWithLines(
      { direction: "sale", customer_id: c.id, issue_date_iso: "2026-12-04", total: 0, discount_pct: 10, tax_pct: 20 },
      [{ description: "Guppy", quantity: 10, unit_price: 2.5 }, { description: "Bag", quantity: 1, unit_price: 1 }],
    );
    expect(inv).toMatchObject({ number: "FR-2026-001", total: 28.08, discount_pct: 10, tax_pct: 20, draft: 0 });
    expect((await invoicesRepo.lines(inv.id)).map((l) => [l.description, l.quantity, l.unit_price])).toEqual([["Guppy", 10, 2.5], ["Bag", 1, 1]]);

    const again = await invoicesRepo.saveWithLines({ direction: "sale", customer_id: c.id, issue_date_iso: "2026-12-05", total: 0 }, [{ description: "Snail", quantity: 3, unit_price: 1 }]);
    expect(again.number).toBe("FR-2026-002");

    const edited = await invoicesRepo.saveWithLines({ direction: "sale", customer_id: c.id, issue_date_iso: "2026-12-04", total: 0, number: inv.number }, [{ description: "Guppy", quantity: 4, unit_price: 2.5 }], inv.id);
    expect(edited).toMatchObject({ id: inv.id, number: "FR-2026-001", total: 10 });
    expect(await invoicesRepo.lines(inv.id)).toHaveLength(1);
  });

  it("duplicates an invoice as a new unpaid draft with the next number", async () => {
    const c = await customersRepo.add({ name: "Bob" });
    const inv = await invoicesRepo.saveWithLines({ direction: "sale", customer_id: c.id, issue_date_iso: "2026-03-01", total: 0, tax_pct: 0 }, [{ description: "Moss", quantity: 2, unit_price: 3 }]);
    await invoicesRepo.markPaid(inv.id, "2026-03-02");
    const copy = await invoicesRepo.duplicate(inv.id, "2026-12-04");
    expect(copy).toMatchObject({ customer_id: c.id, issue_date_iso: "2026-12-04", paid_date_iso: null, draft: 1, total: 6, number: "INV-2026-002" });
    expect(copy.id).not.toBe(inv.id);
    expect((await invoicesRepo.lines(copy.id)).map((l) => l.description)).toEqual(["Moss"]);
  });

  it("removing an invoice removes its lines", async () => {
    const inv = await invoicesRepo.saveWithLines({ direction: "sale", issue_date_iso: "2026-12-04", total: 0 }, [{ description: "Moss", quantity: 1, unit_price: 3 }]);
    await invoicesRepo.remove(inv.id);
    expect(await q("SELECT id FROM invoice_lines")).toEqual([]);
  });
});
