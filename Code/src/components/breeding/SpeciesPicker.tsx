import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { aquadexIndex } from "../../lib/aquadex/catalog";
import { mySpeciesRepo } from "../../lib/repos/mySpecies";
import { showMessage } from "../../lib/confirm";

export interface SpeciesPick {
  name: string;
  slug: string | null;
  scientificName: string | null;
  category: "fish" | "invertebrate";
}

const slugify = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export default function SpeciesPicker({ value, onChange }: { value: SpeciesPick | null; onChange: (v: SpeciesPick) => void }) {
  const qc = useQueryClient();
  const { data: index } = useQuery({ queryKey: ["aquadex-index"], queryFn: aquadexIndex });
  const [text, setText] = useState(value?.name ?? "");
  const [kind, setKind] = useState<"fish" | "invertebrate">("fish");
  const q = text.trim().toLowerCase();
  const matches = q
    ? (index ?? [])
        .filter((e) => (e.category === "fish" || e.category === "invertebrate")
          && [e.commonName, e.scientificName, ...(e.otherNames ?? [])].some((n) => n?.toLowerCase().includes(q)))
        .slice(0, 20)
    : [];
  const none = q !== "" && index !== undefined && matches.length === 0;
  const picked = value !== null && value.name === text;

  const addMine = async () => {
    const name = text.trim();
    try {
      await mySpeciesRepo.save({ kind, name });
      await qc.invalidateQueries({ queryKey: ["aquadex-index"] });
      const fresh = await qc.fetchQuery({ queryKey: ["aquadex-index"], queryFn: aquadexIndex });
      const hit = fresh.find((e) => e.commonName.toLowerCase() === name.toLowerCase());
      onChange({ name, slug: hit?.slug ?? slugify(name), scientificName: hit?.scientificName || null, category: kind });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The species could not be saved.");
    }
  };

  return (
    <div className="grid gap-2">
      <Input
        role="combobox" aria-label="Species" aria-expanded={matches.length > 0 && !picked} aria-controls="species-picker-list"
        aria-autocomplete="list" value={text} onChange={(e) => setText(e.target.value)}
      />
      {matches.length > 0 && !picked && (
        <ul id="species-picker-list" role="listbox" className="neu-inset max-h-48 overflow-y-auto p-1">
          {matches.map((e) => (
            <li
              key={e.slug} role="option" aria-selected={value?.slug === e.slug} className="cursor-pointer px-2 py-1 text-sm hover:underline"
              onClick={() => {
                setText(e.commonName);
                onChange({ name: e.commonName, slug: e.slug, scientificName: e.scientificName || null, category: e.category as "fish" | "invertebrate" });
              }}
            >
              {e.commonName} — {e.scientificName}
            </li>
          ))}
        </ul>
      )}
      {none && (
        <div className="flex flex-wrap items-center gap-2">
          {(["fish", "invertebrate"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} className={`neu-chip ${kind === k ? "neu-pressed" : ""}`} onClick={() => setKind(k)}>
              {k === "fish" ? "Fish" : "Invertebrate"}
            </button>
          ))}
          <Button type="button" variant="outline" onClick={addMine}>Add “{text.trim()}” to My species</Button>
        </div>
      )}
    </div>
  );
}
