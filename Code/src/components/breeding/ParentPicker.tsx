import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { stockRepo } from "../../lib/repos/stock";
import { showMessage } from "../../lib/confirm";
import type { Parent } from "../../lib/breeding";

const ROLES: Parent["role"][] = ["Male", "Female", "Unsexed"];

export default function ParentPicker({ species, tanks, value, onChange }: {
  species: string; tanks: { id: string; name: string }[]; value: Parent[]; onChange: (next: Parent[]) => void;
}) {
  const qc = useQueryClient();
  const key = ["breeding-parent-stock", species, tanks.map((t) => t.id).join(",")];
  const { data: options } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const out: { value: string; text: string }[] = [];
      for (const t of tanks) {
        for (const s of await stockRepo.listByTank(t.id)) {
          if (s.fish_id.toLowerCase() === species.toLowerCase()) {
            out.push({ value: `${t.id}|${s.fish_id}`, text: `${s.fish_id} — ${t.name} (${s.qty})` });
          }
        }
      }
      return out;
    },
  });
  const [pick, setPick] = useState("");
  const [role, setRole] = useState<Parent["role"]>("Unsexed");
  const [notes, setNotes] = useState("");
  const [batch, setBatch] = useState("");
  const chosen = pick || options?.[0]?.value || "";
  const first = tanks[0];

  const add = () => {
    if (!chosen) return;
    const [tank_id = "", ...rest] = chosen.split("|");
    onChange([...value, { tank_id, fish_id: rest.join("|"), role, genetics_notes: notes.trim() || null, from_batch_code: batch.trim() || null }]);
    setNotes(""); setBatch("");
  };
  const addStock = async () => {
    if (!first) return;
    try {
      await stockRepo.add(first.id, species, 2);
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The fish could not be added.");
    }
  };
  const tankName = (id: string) => tanks.find((t) => t.id === id)?.name ?? id;
  const field = "grid gap-1";

  return (
    <div className="grid gap-2">
      {value.length > 0 && (
        <ul aria-label="Current parents" className="grid gap-1">
          {value.map((p, i) => (
            <li key={i} className="neu-inset flex items-center justify-between gap-2 p-2 text-sm">
              <span>{p.fish_id} — {tankName(p.tank_id)} · {p.role}{p.genetics_notes ? ` · ${p.genetics_notes}` : ""}</span>
              <Button type="button" variant="outline" onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove</Button>
            </li>
          ))}
        </ul>
      )}
      {options && options.length === 0 ? (
        first && <Button type="button" variant="outline" onClick={addStock}>Add {species} to {first.name}</Button>
      ) : (
        <>
          <div className={field}>
            <Label htmlFor="pp-fish">Fish</Label>
            <select id="pp-fish" className="neu-inset" value={chosen} onChange={(e) => setPick(e.target.value)}>
              {(options ?? []).map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}
            </select>
          </div>
          <div className={field}>
            <Label htmlFor="pp-role">Role</Label>
            <select id="pp-role" className="neu-inset" value={role} onChange={(e) => setRole(e.target.value as Parent["role"])}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className={field}><Label htmlFor="pp-notes">Genetics notes</Label><Input id="pp-notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className={field}><Label htmlFor="pp-batch">From batch code (optional)</Label><Input id="pp-batch" value={batch} onChange={(e) => setBatch(e.target.value)} /></div>
          <Button type="button" variant="outline" onClick={add}>Add parent</Button>
        </>
      )}
    </div>
  );
}
