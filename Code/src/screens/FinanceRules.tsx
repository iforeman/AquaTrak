import { Plus } from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { financeRulesRepo, type FinanceRule } from "../lib/repos/spending";
import { expenseCategoriesRepo } from "../lib/repos/lookups";
import { askConfirm, showMessage } from "../lib/confirm";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { DenseTable, FluidContainer, FormGrid, PageHeader } from "../components/ui/page";

const MATCH_LABEL: Record<FinanceRule["match"], string> = {
  contains: "Contains",
  starts: "Starts with",
  regex: "Pattern (advanced)",
};
const kindLabel = (kind: FinanceRule["kind"]) => (kind === "expense" ? "Money out" : kind === "income" ? "Money in" : "Any");

interface RuleForm {
  id?: number;
  pattern: string;
  match: FinanceRule["match"];
  category: string;
  kind: "" | "expense" | "income";
  priority: string;
}
const EMPTY: RuleForm = { pattern: "", match: "contains", category: "", kind: "", priority: "0" };

const selectProps = { className: "neu-inset block w-full p-2", style: { color: "var(--neu-text)" } };

const FinanceRules = () => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<RuleForm | null>(null);
  const { data: rules = [], isLoading, isError } = useQuery({ queryKey: ["finance-rules"], queryFn: () => financeRulesRepo.list() });
  const { data: categories = [] } = useQuery({ queryKey: ["expense-categories"], queryFn: () => expenseCategoriesRepo.list() });
  const categoryName = (id: number | null) => categories.find((c) => c.id === id)?.name ?? "—";

  const run = async (fn: () => Promise<unknown>, fallback: string) => {
    try {
      await fn();
      await queryClient.invalidateQueries({ queryKey: ["finance-rules"] });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : fallback);
    }
  };

  const save = async (f: RuleForm) => {
    const pattern = f.pattern.trim();
    if (!pattern || !f.category) {
      await showMessage("Enter the text to match and choose a category.");
      return;
    }
    if (f.match === "regex") {
      try {
        new RegExp(pattern, "i");
      } catch {
        await showMessage("That pattern is not valid, so it would never match.");
        return;
      }
    }
    const input = {
      pattern,
      match: f.match,
      category_id: Number(f.category),
      kind: f.kind || null,
      priority: Math.trunc(Number(f.priority) || 0),
    };
    await run(async () => {
      if (f.id === undefined) await financeRulesRepo.add(input);
      else await financeRulesRepo.update(f.id, input);
      setForm(null);
    }, "Failed to save the rule");
  };

  const remove = async (r: FinanceRule) => {
    const ok = await askConfirm(`Delete the rule for "${r.pattern}"?`, { confirmLabel: "Delete", danger: true });
    if (ok) await run(() => financeRulesRepo.remove(r.id), "Failed to delete the rule");
  };

  const edit = (r: FinanceRule) =>
    setForm({
      id: r.id,
      pattern: r.pattern,
      match: r.match,
      category: r.category_id === null ? "" : String(r.category_id),
      kind: r.kind ?? "",
      priority: String(r.priority),
    });

  return (
    <FluidContainer>
      <PageHeader
        title="Category rules"
        info="An imported statement line takes the category of the first rule that matches it. Higher priority is tried first."
        actions={!form && <Button onClick={() => setForm(EMPTY)}><Plus size={14} aria-hidden /> Add rule</Button>}
      />

      {isError && <p className="text-sm text-destructive">Failed to load the rules</p>}

      {form ? (
        <form
          className="neu-raised space-y-3 rounded-[12px] p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save(form);
          }}
        >
          <FormGrid cols={3}>
            <div>
              <Label htmlFor="rule-pattern">Text to match</Label>
              <Input id="rule-pattern" value={form.pattern} onChange={(e) => setForm({ ...form, pattern: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="rule-match">Match</Label>
              <select id="rule-match" {...selectProps} value={form.match} onChange={(e) => setForm({ ...form, match: e.target.value as RuleForm["match"] })}>
                {Object.entries(MATCH_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="rule-category">Category</Label>
              <select id="rule-category" {...selectProps} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="">— Choose —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="rule-kind">Applies to</Label>
              <select id="rule-kind" {...selectProps} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as RuleForm["kind"] })}>
                <option value="">Any</option>
                <option value="expense">Money out</option>
                <option value="income">Money in</option>
              </select>
            </div>
            <div>
              <Label htmlFor="rule-priority">Priority</Label>
              <Input id="rule-priority" type="number" step="1" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} />
            </div>
          </FormGrid>
          <div className="flex gap-2">
            <Button type="submit">Save</Button>
            <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
          </div>
        </form>
      ) : isLoading ? (
        <p>Loading rules…</p>
      ) : rules.length === 0 ? (
        <p className="text-[var(--neu-text-muted)]">No rules yet. Add one so imported lines get a category.</p>
      ) : (
        <DenseTable label="Rules" cols={["auto", "10rem", "12rem", "8rem", "6rem", "11rem"]} minWidth="52rem">
          <thead>
            <tr>
              <th>Text to match</th>
              <th>Match</th>
              <th>Category</th>
              <th>Money in/out</th>
              <th className="text-right">Priority</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td className="truncate" title={r.pattern}>{r.pattern}</td>
                <td>{MATCH_LABEL[r.match]}</td>
                <td className="truncate">{categoryName(r.category_id)}</td>
                <td>{kindLabel(r.kind)}</td>
                <td className="text-right tabular-nums">{r.priority}</td>
                <td>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" aria-label={`Edit rule ${r.pattern}`} onClick={() => edit(r)}>Edit</Button>
                    <Button type="button" variant="destructive" aria-label={`Delete rule ${r.pattern}`} onClick={() => void remove(r)}>Delete</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </DenseTable>
      )}
    </FluidContainer>
  );
};

export default FinanceRules;
