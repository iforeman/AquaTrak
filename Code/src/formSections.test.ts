import { describe, it, expect } from "vitest";
import tankDetails from "./components/TankDetailsForm.tsx?raw";
import addLog from "./components/AddLogEntry.tsx?raw";
import supplies from "./screens/Supplies.tsx?raw";
import suppliers from "./components/SupplierFields.tsx?raw";
import waterTest from "./screens/WaterTest.tsx?raw";
import waterTestTable from "./components/water/WaterTestTable.tsx?raw";
import care from "./screens/Care.tsx?raw";

const title = (t: string) => `<SectionTitle>${t}</SectionTitle>`;
const inOrder = (src: string, needles: string[]) => {
  let at = -1;
  for (const n of needles) {
    const i = src.indexOf(n);
    expect(i, `${n} missing`).toBeGreaterThan(-1);
    expect(src.indexOf(n, i + 1), `${n} appears twice`).toBe(-1);
    expect(i, `${n} out of order`).toBeGreaterThan(at);
    at = i;
  }
};
const titles = (src: string) => (src.match(/<SectionTitle>/g) ?? []).length;

describe("T148 TankDetailsForm sections", () => {
  it("Basics, Substrate, Target water, Notes", () => {
    expect(tankDetails).toContain('import { SectionTitle } from "./ui/sectionTitle";');
    inOrder(tankDetails, [title("Basics"), 'htmlFor="detail-type"', 'htmlFor="detail-status"', 'htmlFor="detail-store"',
      title("Substrate"), 'htmlFor="detail-substrate"', 'htmlFor="detail-substrate-height"',
      title("Target water"), 'htmlFor="detail-ph"', 'htmlFor="detail-temp"',
      title("Notes"), 'htmlFor="detail-description"', 'htmlFor="detail-notes"']);
    expect(titles(tankDetails)).toBe(4);
  });
});

describe("T148 AddLogEntry sections", () => {
  it("Entry, then When and notes", () => {
    expect(addLog).toMatch(/import \{ SectionTitle \} from ["']\.\/ui\/sectionTitle["'];/);
    inOrder(addLog, [title("Entry"), 'htmlFor="log-event"', 'htmlFor="log-title"',
      title("When and notes"), 'htmlFor="log-date"', 'htmlFor="log-notes"', 'htmlFor="log-photo"']);
    expect(titles(addLog)).toBe(2);
  });
});

describe("T148 Supplies form sections", () => {
  it("Item, then Purchase", () => {
    expect(supplies).toContain("import { SectionTitle } from '../components/ui/sectionTitle';");
    inOrder(supplies, [title("Item"), '<Field label="Type">', '<Field label="Product name">', '<Field label="Amount left">',
      title("Purchase"), '<Field label="Price">', '<Field label="Supplier">', '<Field label="Expense category">']);
    expect(titles(supplies)).toBe(2);
  });
});

describe("T148 Suppliers form sections", () => {
  it("Name and address, Contact, Other", () => {
    expect(suppliers).toMatch(/import \{ SectionTitle \} from ["']\.\/ui\/sectionTitle["'];/);
    inOrder(suppliers, [title("Name and address"), 'text("name"', 'text("country"',
      title("Contact"), 'text("phone"', 'text("contact"',
      title("Other"), '<Label htmlFor="supplier-notes">', '<Label htmlFor="supplier-hidden">']);
    expect(titles(suppliers)).toBe(3);
  });
});

describe("T149 WaterTest sections", () => {
  it("Nitrogen cycle, Core, Nutrients and gases, then Minerals and other; Regular tests, then added Ad-Hoc ones", () => {
    inOrder(waterTestTable, ["ppm('ammonia', 'Ammonia', 'Nitrogen cycle')", "ppm('nitrate'", "name: 'ph'", "name: 'conductivity'",
      "ppm('co2', 'CO₂', 'Nutrients and gases')", "ppm('chlorine'", "ppm('iron', 'Iron', 'Minerals and other')", "ppm('iodine'"]);
    expect(waterTestTable).toContain('<th scope="colgroup" colSpan={5}');
    inOrder(waterTest, ['aria-label="Date and time"', "rows={rows.filter((r) => main.includes(r.name))}",
      "rows={rows.filter((r) => extra.includes(r.name))}", 'aria-label="Add Ad-Hoc Test"', 'aria-label="Event tags"']);
  });
});

describe("T149 Care task form sections", () => {
  it("Task, Repeat, Details", () => {
    expect(care).toMatch(/import \{ SectionTitle \} from ["'](@\/components|\.\.\/components)\/ui\/sectionTitle["'];/);
    const form = care.slice(care.indexOf("Add New Care Task"));
    inOrder(form, [title("Task"), ">Task</label>", title("Repeat"), ">Repeat</label>", ">Ends on (optional)</label>",
      title("Details"), ">Log as</label>", ">Priority</label>", ">Notes</label>"]);
    expect(titles(care)).toBe(3);
  });
});
