import { describe, it, expect, vi, beforeEach } from "vitest";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({
  invoke: invokeMock,
  convertFileSrc: (p: string) => `asset://localhost/${encodeURIComponent(p)}`,
}));
vi.mock("@tauri-apps/api/path", () => ({ appDataDir: async () => "/data/app" }));

import { storeDocument, documentUrl, isPdf, readInvoice, DOCUMENT_ACCEPT } from "./documents";
import tauriConf from "../../src-tauri/tauri.conf.json";
import libRs from "../../src-tauri/src/lib.rs?raw";

beforeEach(() => invokeMock.mockReset());

describe("documents (35-build-01 T237)", () => {
  it("stores a file's bytes with its name in a header and returns where it went", async () => {
    invokeMock.mockResolvedValue("documents/ab/cd/abcd.pdf");
    const file = new File([new Uint8Array([37, 80, 68, 70, 45])], "Receipt März.pdf", { type: "application/pdf" });
    expect(await storeDocument(file)).toEqual({ path: "documents/ab/cd/abcd.pdf", name: "Receipt März.pdf" });
    const [cmd, body, opts] = invokeMock.mock.calls[0]!;
    expect(cmd).toBe("store_document");
    expect(body).toBeInstanceOf(Uint8Array);
    expect([...(body as Uint8Array)]).toEqual([37, 80, 68, 70, 45]);
    expect(decodeURIComponent((opts as { headers: Record<string, string> }).headers["x-name"]!)).toBe("Receipt März.pdf");
  });

  it("turns a stored path into a URL the webview can show, and knows a PDF", async () => {
    expect(await documentUrl("documents/ab/cd/abcd.pdf")).toBe(
      `asset://localhost/${encodeURIComponent("/data/app/documents/ab/cd/abcd.pdf")}`,
    );
    expect(isPdf("documents/ab/cd/abcd.pdf")).toBe(true);
    expect(isPdf("documents/ab/cd/abcd.JPG")).toBe(false);
    expect(DOCUMENT_ACCEPT).toContain("application/pdf");
    expect(DOCUMENT_ACCEPT).toContain("image/");
  });

  it("reads a photo of an invoice with the vision model", async () => {
    const draft = { supplier: "Aqua Shop", number: "INV-7", issue_date: "2026-03-01", total: 19.99, warranty_until: "2028-03-01" };
    invokeMock.mockResolvedValue(draft);
    const photo = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "inv.jpg", { type: "image/jpeg" });
    expect(await readInvoice(photo)).toEqual(draft);
    const [cmd, args] = invokeMock.mock.calls.at(-1)!;
    expect(cmd).toBe("read_invoice");
    expect((args as { imageB64: string }).imageB64).toBe(btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0)));
  });

  it("does not send a PDF to the vision model", async () => {
    const pdf = new File([new Uint8Array([37, 80, 68, 70])], "a.pdf", { type: "application/pdf" });
    await expect(readInvoice(pdf)).rejects.toThrow(/photo/i);
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("the commands are registered and the webview may load stored documents", () => {
    expect(libRs).toMatch(/documents::store_document/);
    expect(libRs).toMatch(/documents::read_invoice/);
    const scope = (tauriConf as { app: { security: { assetProtocol: { scope: string[] } } } }).app.security.assetProtocol.scope;
    expect(scope).toContain("$APPDATA/documents/**");
  });
});
