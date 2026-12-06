import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Supplier } from "../../lib/types";
import { emptySupplierForm, supplierInputOf, supplierFormError, type SupplierForm } from "../../lib/supplierForm";

const { addMock, listMock } = vi.hoisted(() => ({ addMock: vi.fn(), listMock: vi.fn() }));
vi.mock("../../lib/repos/suppliers", () => ({ suppliersRepo: { add: addMock, list: listMock } }));

import { SupplierPicker, SupplierDialog, addSupplierFromForm, findSupplierByName, NEW_SUPPLIER } from "./SupplierPicker";
import { SupplierFields } from "../SupplierFields";
import picker from "./SupplierPicker.tsx?raw";
import equipment from "../../screens/Equipment.tsx?raw";
import suppliersScreen from "../../screens/Suppliers.tsx?raw";

const shop = (id: number, name: string) => ({ id, name }) as Supplier;
const LIST = [shop(1, "Aqua Shop"), shop(2, "Fish World")];
const form = (over: Partial<SupplierForm>): SupplierForm => ({ ...emptySupplierForm(), ...over });

beforeEach(() => {
  addMock.mockReset();
  listMock.mockReset();
  listMock.mockResolvedValue([...LIST, { ...shop(7, "Old Reef"), hidden: 1 }]);
  addMock.mockImplementation(async (input: { name: string }) => shop(9, input.name));
});

describe("SupplierPicker", () => {
  it("lists the suppliers, a blank choice and '+ Add a new supplier…' last", () => {
    const html = renderToStaticMarkup(<SupplierPicker suppliers={LIST} value={2} onChange={() => {}} onAdded={() => {}} />);
    expect(html).toContain('aria-label="Supplier"');
    expect(html).toContain(">Aqua Shop<");
    expect(html).toContain(">Fish World<");
    expect(html).toMatch(new RegExp(`<option value="${NEW_SUPPLIER}">\\+ Add a new supplier…</option></select>`));
  });

  it("opens the full supplier dialog, not a one-line name box", () => {
    expect(picker).toContain("if (v === NEW_SUPPLIER) setAdding(true);");
    expect(picker).toMatch(/<SupplierDialog\s+open=\{adding\}/);
    expect(picker).toContain("<SupplierFields form={form} set={set} autoFocus showHiddenToggle={false} />");
    expect(picker).not.toContain('aria-label="New supplier name"');
    expect(picker).not.toContain("addSupplierByName");
  });

  it("the dialog saves, selects the new shop and has Back and Delete", () => {
    expect(picker).toContain("onAdded(s);");
    expect(picker).toContain("onChange(s.id);");
    expect(picker).toContain("<FormActions isNew disabled={saving} onBack={close} onDelete={close} />");
    expect(picker).toContain("Save supplier");
    expect(renderToStaticMarkup(<SupplierDialog open={false} suppliers={LIST} onClose={() => {}} onSaved={() => {}} />)).toBe("");
  });

  it("finds a shop by name, trimmed and in any case", () => {
    expect(findSupplierByName(LIST, "  fish WORLD ")?.id).toBe(2);
    expect(findSupplierByName(LIST, "Nope")).toBeUndefined();
    expect(findSupplierByName(LIST, "  ")).toBeUndefined();
  });

  it("is the Supplier field of the Add / Edit equipment form", () => {
    expect(equipment).toMatch(/import \{ SupplierPicker \} from ['"]\.\.\/components\/equipment\/SupplierPicker['"]/);
    expect(equipment).toMatch(/<Field label="Supplier">\s*<SupplierPicker/);
    expect(equipment).toContain("onAdded={(s) => setSuppliers((list) => [...list, s])}");
  });
});

describe("SupplierFields: every Suppliers field, in both places", () => {
  it("draws name, address, contact, website, notes and the hide box", () => {
    const html = renderToStaticMarkup(<SupplierFields form={emptySupplierForm()} set={() => {}} />);
    for (const label of ["Name", "Address", "Address (line 2)", "Postal code", "City", "Country", "Phone", "Email", "Website", "Contact", "Notes", "Don&#x27;t show in supplier pickers"]) {
      expect(html).toContain(`>${label}`);
    }
    for (const id of ["name", "address", "address_line2", "postal_code", "city", "country", "phone", "email", "website", "contact", "notes", "hidden"]) {
      expect(html).toContain(`id="supplier-${id}"`);
    }
  });

  it("the Suppliers screen uses the same fields and save helpers", () => {
    expect(suppliersScreen).toContain('import { SupplierFields } from "../components/SupplierFields";');
    expect(suppliersScreen).toContain("<SupplierFields form={form} set={set} wide />");
    expect(suppliersScreen).toContain("supplierInputOf(form)");
    expect(suppliersScreen).toContain("supplierFormError(form)");
    expect(suppliersScreen).not.toContain("const toInput");
  });
});

describe("addSupplierFromForm", () => {
  it("saves every field, trimmed, blanks as null, the website as a full link", async () => {
    const s = await addSupplierFromForm(LIST, form({ name: "  Reef Store ", city: " Leeds ", phone: "0113 000", website: "reef.example", notes: "Opens 9–5" }));
    expect(addMock).toHaveBeenCalledWith({
      name: "Reef Store",
      address: null,
      address_line2: null,
      postal_code: null,
      city: "Leeds",
      country: null,
      phone: "0113 000",
      email: null,
      url: "https://reef.example",
      contact: null,
      notes: "Opens 9–5",
      hidden: false,
    });
    expect(s).toEqual(shop(9, "Reef Store"));
  });

  it("refuses a name already on file, in any case, without saving", async () => {
    await expect(addSupplierFromForm(LIST, form({ name: "aqua SHOP", city: "York" }))).rejects.toThrow('"Aqua Shop" is already on file. Pick it from the Supplier list.');
    expect(addMock).not.toHaveBeenCalled();
  });

  it("refuses a name that is on file but hidden, without saving", async () => {
    await expect(addSupplierFromForm(LIST, form({ name: " old reef " }))).rejects.toThrow('"Old Reef" is on file but hidden. Show it again on the Suppliers screen.');
    expect(listMock).toHaveBeenCalledWith({ includeHidden: true });
    expect(addMock).not.toHaveBeenCalled();
  });

  it("never saves a shop added from the equipment form as hidden", async () => {
    await addSupplierFromForm(LIST, form({ name: "Tank Town", hidden: true }));
    expect(addMock.mock.calls[0]![0].hidden).toBe(false);
  });

  it("the dialog has no 'Don't show in supplier pickers' box; the Suppliers screen keeps it", () => {
    const off = renderToStaticMarkup(<SupplierFields form={emptySupplierForm()} set={() => {}} showHiddenToggle={false} />);
    expect(off).not.toContain('id="supplier-hidden"');
    expect(off).toContain('id="supplier-notes"');
  });

  it("refuses a blank name or a bad email without saving", async () => {
    await expect(addSupplierFromForm(LIST, form({ name: "   " }))).rejects.toThrow("Name is required");
    await expect(addSupplierFromForm(LIST, form({ name: "New", email: "nope" }))).rejects.toThrow("Enter a valid email address");
    expect(addMock).not.toHaveBeenCalled();
  });

  it("supplierInputOf and supplierFormError are the shared pure helpers", () => {
    expect(supplierInputOf(form({ name: "A", hidden: true })).hidden).toBe(true);
    expect(supplierInputOf(form({ name: "A", website: "  " })).url).toBeNull();
    expect(supplierFormError(form({ name: "A" }))).toBeNull();
    expect(supplierFormError(form({ name: "", email: "x" }))).toBe("Name is required · Enter a valid email address");
    expect(supplierFormError(form({ name: "A", website: "shop.example" }))).toBeNull(); // bare domain, as the placeholder offers
  });
});
