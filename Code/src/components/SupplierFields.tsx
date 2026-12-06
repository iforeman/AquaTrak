import type { ReactNode } from "react";
import type { SupplierForm } from "../lib/supplierForm";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { SectionTitle } from "./ui/sectionTitle";

const Field = ({ id, label, required, children }: { id: string; label: string; required?: boolean; children: ReactNode }) => (
  <div className="space-y-2">
    <Label htmlFor={id} className="flex items-center gap-1">
      {label}
      {required && <span className="text-destructive">*</span>}
    </Label>
    {children}
  </div>
);

export function SupplierFields({
  form,
  set,
  autoFocus,
  showHiddenToggle = true,
  wide = false,
}: {
  form: SupplierForm;
  set: <K extends keyof SupplierForm>(key: K, value: SupplierForm[K]) => void;
  autoFocus?: boolean;
  showHiddenToggle?: boolean;
  wide?: boolean;
}) {
  const text = (key: Exclude<keyof SupplierForm, "hidden" | "notes">, label: string, extra: { type?: string; placeholder?: string; required?: boolean } = {}) => (
    <Field id={`supplier-${key}`} label={label} required={extra.required}>
      <Input
        id={`supplier-${key}`}
        type={extra.type}
        placeholder={extra.placeholder}
        autoFocus={key === "name" ? autoFocus : undefined}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
      />
    </Field>
  );
  return (
    <div className={wide ? "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4" : "space-y-4"}>
      <div className="col-span-full"><SectionTitle>Name and address</SectionTitle></div>
      {text("name", "Name", { required: true, placeholder: "e.g. Aquarisk Online" })}
      {text("address", "Address")}
      {text("address_line2", "Address (line 2)")}
      {text("postal_code", "Postal code")}
      {text("city", "City")}
      {text("country", "Country")}

      <div className="col-span-full"><SectionTitle>Contact</SectionTitle></div>
      {text("phone", "Phone", { type: "tel" })}
      {text("email", "Email", { type: "email" })}
      {text("website", "Website", { placeholder: "example.com or https://example.com" })}
      {text("contact", "Contact")}

      <div className="col-span-full"><SectionTitle>Other</SectionTitle></div>
      <div className="col-span-full space-y-2">
        <Label htmlFor="supplier-notes">Notes</Label>
        <textarea
          id="supplier-notes"
          rows={3}
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
          className="neu-inset w-full text-sm"
        />
      </div>

      {showHiddenToggle ? (
        <div className="col-span-full flex items-center gap-2 pt-1">
          <input id="supplier-hidden" type="checkbox" checked={form.hidden} onChange={(e) => set("hidden", e.target.checked)} />
          <Label htmlFor="supplier-hidden">Don't show in supplier pickers</Label>
        </div>
      ) : null}
    </div>
  );
}

export default SupplierFields;
