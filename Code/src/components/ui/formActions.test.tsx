import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FormActions, ConfirmDelete, confirmText } from "./formActions";
import addTank from "../AddTankDialog.tsx?raw";
import addLog from "../AddLogEntry.tsx?raw";
import mySpecies from "../aquadex/MySpeciesForm.tsx?raw";
import budget from "../budget/BudgetEntryForm.tsx?raw";
import equipment from "../../screens/Equipment.tsx?raw";
import supplies from "../../screens/Supplies.tsx?raw";
import suppliers from "../../screens/Suppliers.tsx?raw";
import waterTest from "../../screens/WaterTest.tsx?raw";
import tapWater from "../../screens/TapWater.tsx?raw";
import care from "../../screens/Care.tsx?raw";
import scanReview from "../../screens/TankScanReview.tsx?raw";
import stock from "../../screens/Stock.tsx?raw";
import editTank from "../../screens/EditTank.tsx?raw";

const noop = () => {};

describe("FormActions", () => {
  const html = renderToStaticMarkup(<FormActions onBack={noop} onDelete={noop} />);

  it("shows Back then Delete, both plain buttons (never a form submit)", () => {
    expect(html.indexOf(">Back</button>")).toBeGreaterThan(-1);
    expect(html.indexOf(">Delete</button>")).toBeGreaterThan(html.indexOf(">Back</button>"));
    expect(html.match(/<button type="button"/g)).toHaveLength(2);
    expect(html).not.toContain('type="submit"');
  });

  it("paints Delete in the bad colour and greys both out while saving", () => {
    expect(html).toContain("text-[var(--neu-bad)]");
    const busy = renderToStaticMarkup(<FormActions onBack={noop} onDelete={noop} disabled />);
    expect(busy.match(/\sdisabled=""/g)).toHaveLength(2);
  });

  it("asks before deleting: discard for a new entry, delete for a saved one", () => {
    expect(confirmText(true)).toBe("Discard this entry?");
    expect(confirmText(false)).toBe("Delete this for good?");
    const ask = renderToStaticMarkup(<ConfirmDelete isNew={false} onYes={noop} onKeep={noop} />);
    expect(ask).toContain("Delete this for good?");
    expect(ask).toContain(">Yes, delete</button>");
    expect(ask).toContain(">Keep</button>");
    expect(renderToStaticMarkup(<ConfirmDelete isNew onYes={noop} onKeep={noop} />)).toContain(">Yes, discard</button>");
  });
});

const SCREENS: [string, string, number][] = [
  ["Add an aquarium", addTank, 1],
  ["Edit tank", editTank, 1],
  ["Scan a tank", scanReview, 1],
  ["Add entry (logbook)", addLog, 1],
  ["My species", mySpecies, 1],
  ["Budget entry + New item", budget, 1], // 35-build-01: the entry form has Back and Clear; only New item has Delete
  ["Equipment", equipment, 1],
  ["Supplies (Pantry)", supplies, 1],
  ["Suppliers", suppliers, 1],
  ["Water test", waterTest, 1],
  ["Tap water", tapWater, 1],
  ["Care task", care, 1],
  ["Add fish (Stock)", stock, 1],
];

describe("Back and Delete on every input screen", () => {
  it.each(SCREENS)("%s has Back and Delete", (_name, src, forms) => {
    expect(src).toMatch(/import \{ FormActions \} from ['"][./@a-z/]*formActions['"]/);
    expect(src.match(/<FormActions[\s>]/g)?.length ?? 0).toBe(forms);
  });

  it("Back replaced Cancel on the forms (only the removal confirms keep a Cancel)", () => {
    for (const [name, src] of SCREENS) {
      const cancels = src.match(/>\s*Cancel\s*</g)?.length ?? 0;
      const allowed = name === "Equipment" || name === "Add fish (Stock)" ? 1 : 0;
      expect(cancels, name).toBe(allowed);
    }
  });

  it("the other screens' Delete is wired to its handler (source text)", () => {
    expect(suppliers).toContain("if (row) await removeSupplier(row);");
    expect(equipment).toContain("if (row) openRemove(row);");
    expect(addTank).toContain("await deleteTank(newTankId);");
    expect(editTank).toContain("onDelete={() => setDeleteOpen(true)}");
  });
});
