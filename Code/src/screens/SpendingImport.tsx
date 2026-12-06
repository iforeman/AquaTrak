import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { applyRules, findDuplicates } from "../lib/finance/hobby";
import { mapStatement, parseCsv } from "../lib/finance/statements";
import { readXlsx } from "../lib/finance/xlsx";
import { financeRulesRepo, statementImportRepo, type StatementImport } from "../lib/repos/spending";
import { expenseCategoriesRepo } from "../lib/repos/lookups";
import { formatDate, formatMoney, useMoney } from "../lib/money";
import { askConfirm, showMessage } from "../lib/confirm";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { DenseTable, FluidContainer, PageHeader } from "../components/ui/page";

interface Statement {
  name: string;
  rows: string[][];
}

const EXPECTED =
  "No statement lines found. The first row needs a Date column and an Amount column (or Paid out and Paid in columns), with dates written like 31/01/2026 or 2026-01-31.";

const entries = (n: number) => `${n} ${n === 1 ? "entry" : "entries"}`;

const SpendingImport = ({ initialFile }: { initialFile?: Statement }) => {
  const queryClient = useQueryClient();
  const { currency } = useMoney();
  const [file, setFile] = useState<Statement | null>(initialFile ?? null);
  const [chosen, setChosen] = useState<Record<number, number | null>>({});
  const [skipped, setSkipped] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);

  const { data: rules } = useQuery({ queryKey: ["finance-rules"], queryFn: () => financeRulesRepo.list() });
  const { data: categories } = useQuery({ queryKey: ["expense-categories"], queryFn: () => expenseCategoriesRepo.list() });
  const { data: hashes } = useQuery({
    queryKey: ["statement-hashes"],
    queryFn: () => statementImportRepo.existingHashes(),
    refetchOnMount: "always", // 39-help-01: entries may have been deleted since the last visit
  });
  const { data: imports = [] } = useQuery<StatementImport[]>({
    queryKey: ["statement-imports"],
    queryFn: () => statementImportRepo.list(),
  });

  const ready = file && rules && categories && hashes;
  const lines = ready ? applyRules(mapStatement(file.rows), rules) : [];
  const duplicate = ready ? findDuplicates(lines, hashes) : [];
  const review = lines.map((l, i) => ({
    ...l,
    category_id: i in chosen ? chosen[i]! : l.category_id,
    skip: skipped[i] ?? duplicate[i]!,
  }));
  const saving = review.filter((l) => !l.skip).length;

  const show = (next: Statement | null) => {
    setFile(next);
    setChosen({});
    setSkipped({});
  };

  const pick = async (picked: File) => {
    show(null);
    try {
      const buffer = await picked.arrayBuffer();
      const rows = /\.xlsx$/i.test(picked.name)
        ? await readXlsx(new Uint8Array(buffer))
        : parseCsv(new TextDecoder().decode(buffer));
      if (mapStatement(rows).length === 0) await showMessage(EXPECTED);
      else show({ name: picked.name, rows });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "Could not read that file");
    }
  };

  const refresh = async () => {
    for (const key of ["budget", "statement-hashes", "statement-imports"])
      await queryClient.invalidateQueries({ queryKey: [key] });
  };

  const run = async (fn: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const result = await statementImportRepo.commit(file!.name, review);
      show(null);
      await refresh();
      await showMessage(`Saved ${entries(result.added)}; skipped ${result.skipped}.`);
    }, "Failed to save the import");

  const undo = async (i: StatementImport) => {
    const ok = await askConfirm(`Undo the import of "${i.file_name}"? The ${entries(i.added)} it saved will be deleted.`, {
      confirmLabel: "Undo import",
      danger: true,
    });
    if (!ok) return;
    await run(async () => {
      await statementImportRepo.undo(i.id);
      await refresh();
    }, "Failed to undo the import");
  };

  return (
    <FluidContainer>
      <PageHeader
        title="Import spending"
        info="Pick a CSV or Excel statement from your bank, check each line, then save. Nothing leaves this computer."
      />

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="statement-file" className="mb-0">Bank statement (CSV or Excel)</Label>
        <Input
          id="statement-file"
          type="file"
          accept=".csv,.xlsx"
          className="w-auto"
          disabled={busy}
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = "";
            if (picked) void pick(picked);
          }}
        />
      </div>

      {ready && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-[var(--neu-text)]">{file.name}</h2>
            <div className="ml-auto flex gap-2">
              <Button type="button" variant="outline" onClick={() => show(null)} disabled={busy}>Cancel</Button>
              <Button type="button" onClick={() => void save()} disabled={busy || saving === 0}>
                Save {entries(saving)}
              </Button>
            </div>
          </div>
          <DenseTable label="Statement lines" cols={["7rem", "auto", "10rem", "14rem", "11rem"]} minWidth="54rem">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th className="text-right">Amount</th>
                <th>Category</th>
                <th>Skip</th>
              </tr>
            </thead>
            <tbody>
              {review.map((l, i) => (
                <tr key={i}>
                  <td className="whitespace-nowrap">{formatDate(l.date_iso)}</td>
                  <td className="truncate" title={l.description}>{l.description}</td>
                  <td
                    className="whitespace-nowrap text-right tabular-nums"
                    style={{ color: l.amount < 0 ? "var(--neu-text)" : "var(--neu-ok)" }}
                  >
                    {l.amount < 0 ? "Out" : "In"} {formatMoney(Math.abs(l.amount), currency)}
                  </td>
                  <td>
                    <select
                      aria-label={`Category for ${l.description}`}
                      className="neu-inset block w-full p-1"
                      style={{ color: "var(--neu-text)" }}
                      value={l.category_id ?? ""}
                      onChange={(e) => setChosen({ ...chosen, [i]: e.target.value ? Number(e.target.value) : null })}
                    >
                      <option value="">— None —</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label={`Skip ${l.description}`}
                        className="accent-[var(--neu-accent)]"
                        checked={l.skip}
                        onChange={(e) => setSkipped({ ...skipped, [i]: e.target.checked })}
                      />
                      {duplicate[i] && <span className="neu-chip whitespace-nowrap text-[var(--neu-warn)]">Already booked</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </DenseTable>
        </>
      )}

      <h2 className="font-semibold text-[var(--neu-text)]">Past imports</h2>
      {imports.length === 0 ? (
        <p className="text-sm text-[var(--neu-text-muted)]">Nothing imported yet.</p>
      ) : (
        <ul className="neu-raised divide-y divide-[var(--neu-border)] rounded-[12px]">
          {imports.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm">
              <span className="font-semibold text-[var(--neu-text)]">{i.file_name}</span>
              <span className="text-[var(--neu-text-muted)]">
                {formatDate(i.imported_at.slice(0, 10))} · {i.added} of {i.rows} lines saved
              </span>
              <Button
                type="button"
                variant="outline"
                className="ml-auto"
                aria-label={`Undo ${i.file_name}`}
                disabled={busy}
                onClick={() => void undo(i)}
              >
                Undo
              </Button>
            </li>
          ))}
        </ul>
      )}
    </FluidContainer>
  );
};

export default SpendingImport;
