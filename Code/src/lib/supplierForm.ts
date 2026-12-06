import type { SupplierInput } from "./repos/suppliers";

export interface SupplierForm {
  name: string; // required
  address: string; // address line 1
  address_line2: string; // address line 2
  postal_code: string; // postal / zip code
  city: string;
  country: string;
  phone: string;
  email: string; // distinct from `contact` (a name / person)
  website: string; // stored via normaliseWebsite, then null-when-blank
  contact: string; // a name / person
  notes: string; // free text, may be multi-line
  hidden: boolean; // "Don't show in supplier pickers"
}

export const emptySupplierForm = (): SupplierForm => ({
  name: "",
  address: "",
  address_line2: "",
  postal_code: "",
  city: "",
  country: "",
  phone: "",
  email: "",
  website: "",
  contact: "",
  notes: "",
  hidden: false,
});

export const looksLikeEmail = (value: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export const hasHttpScheme = (value: string): boolean =>
  /^(https?:\/\/)/i.test(value.trim());

export const safeHref = (value: string | null | undefined): string | undefined =>
  value && hasHttpScheme(value) ? value.trim() : undefined;

export const normaliseWebsite = (raw: string): string => {
  const trimmed = raw.trim();
  if (trimmed === "") return "";
  if (hasHttpScheme(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

export interface SupplierFormErrors {
  ok: boolean;
  errors: Partial<Record<keyof SupplierForm, string>>;
}

export const validateSupplier = (form: SupplierForm): SupplierFormErrors => {
  const errors: Partial<Record<keyof SupplierForm, string>> = {};

  if (form.name.trim() === "") {
    errors.name = "Name is required";
  }
  if (form.email.trim() !== "" && !looksLikeEmail(form.email)) {
    errors.email = "Enter a valid email address";
  }
  if (form.website.trim() !== "" && !hasHttpScheme(form.website)) {
    errors.website = "Website must start with http:// or https://";
  }

  return { ok: Object.keys(errors).length === 0, errors };
};

export const supplierInputOf = (f: SupplierForm): SupplierInput => {
  const blank = (v: string) => {
    const t = v.trim();
    return t === "" ? null : t;
  };
  const website = normaliseWebsite(f.website);
  return {
    name: f.name.trim(),
    address: blank(f.address),
    address_line2: blank(f.address_line2),
    postal_code: blank(f.postal_code),
    city: blank(f.city),
    country: blank(f.country),
    phone: blank(f.phone),
    email: blank(f.email),
    url: website === "" ? null : website,
    contact: blank(f.contact),
    notes: f.notes.length === 0 ? null : f.notes,
    hidden: f.hidden,
  };
};

export const supplierFormError = (form: SupplierForm): string | null => {
  const check = validateSupplier({ ...form, website: normaliseWebsite(form.website) });
  if (check.ok) return null;
  return [check.errors.name, check.errors.email, check.errors.website].filter(Boolean).join(" · ") || "Please fix the highlighted fields.";
};
