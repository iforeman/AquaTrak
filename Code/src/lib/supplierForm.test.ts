import { describe, it, expect } from "vitest";
import {
  validateSupplier,
  normaliseWebsite,
  looksLikeEmail,
  hasHttpScheme,
  safeHref,
  emptySupplierForm,
  type SupplierForm,
} from "./supplierForm";

const form = (overrides: Partial<SupplierForm> = {}): SupplierForm => ({
  ...emptySupplierForm(),
  ...overrides,
});

describe("validateSupplier", () => {
  it("fails when the name is blank", () => {
    const res = validateSupplier(form({ name: "   " }));
    expect(res.ok).toBe(false);
    expect(res.errors.name).toBeTruthy();
  });

  it("passes with a name, no email, no website", () => {
    const res = validateSupplier(form({ name: "Aquarisk Online" }));
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual({});
  });

  it("flags an email that does not look like an email", () => {
    const res = validateSupplier(form({ name: "Shop", email: "not-an-email" }));
    expect(res.ok).toBe(false);
    expect(res.errors.email).toBeTruthy();
  });

  it("accepts a well-formed email", () => {
    const res = validateSupplier(form({ name: "Shop", email: "orders@example.com" }));
    expect(res.ok).toBe(true);
  });

  it("flags a website with no scheme", () => {
    const res = validateSupplier(form({ name: "Shop", website: "example.com" }));
    expect(res.ok).toBe(false);
    expect(res.errors.website).toBeTruthy();
  });

  it("accepts a website that already carries a scheme", () => {
    const res = validateSupplier(form({
      name: "Shop",
      website: "https://example.com",
      email: "orders@example.com",
    }));
    expect(res.ok).toBe(true);
  });

  it("surfaces all the field errors at once", () => {
    const res = validateSupplier(form({
      name: "",
      email: "nope",
      website: "plainhost",
    }));
    expect(res.ok).toBe(false);
    expect(Object.keys(res.errors).sort()).toEqual(["email", "name", "website"]);
  });
});

describe("normaliseWebsite", () => {
  it("prepends https:// to a bare domain", () => {
    expect(normaliseWebsite("example.com")).toBe("https://example.com");
  });

  it("preserves an existing scheme", () => {
    expect(normaliseWebsite("http://example.com")).toBe("http://example.com");
    expect(normaliseWebsite("https://example.com")).toBe("https://example.com");
  });

  it("trims surrounding whitespace", () => {
    expect(normaliseWebsite("  example.com  ")).toBe("https://example.com");
  });

  it("returns '' for empty / whitespace-only input", () => {
    expect(normaliseWebsite("")).toBe("");
    expect(normaliseWebsite("   ")).toBe("");
  });
});

describe("email / scheme predicates", () => {
  it("looksLikeEmail rejects non-addresses and accepts addresses", () => {
    expect(looksLikeEmail("plain")).toBe(false);
    expect(looksLikeEmail("a@b")).toBe(false); // no dot in domain
    expect(looksLikeEmail("a@b.c")).toBe(true);
  });

  it("hasHttpScheme recognises http and https (case-insensitive)", () => {
    expect(hasHttpScheme("HTTP://x.com")).toBe(true);
    expect(hasHttpScheme("https://x.com")).toBe(true);
    expect(hasHttpScheme("x.com")).toBe(false);
  });
});

describe("safeHref", () => {
  it("passes http/https and blocks other schemes", () => {
    expect(safeHref(" https://shop.example/x ")).toBe("https://shop.example/x");
    expect(safeHref("http://a.b")).toBe("http://a.b");
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref("data:text/html,x")).toBeUndefined();
    expect(safeHref(null)).toBeUndefined();
  });
});
