import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Diagnose, { analyzePhoto } from "./Diagnose";

describe("Diagnose screen (mount smoke)", () => {
  it("renders with the analyse button disabled until a photo is picked", () => {
    const html = renderToStaticMarkup(<Diagnose />);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Analyze Fish Health<\/button>/);
    expect(html).toContain("neu-btn-primary w-full sm:w-auto");
  });

  it("analyzePhoto sends the photo as base64 and resolves with the diagnosis", async () => {
    const result = { condition: "Ich", confidence: 0.8, treatmentSteps: ["Raise temp"] };
    let sent = "";
    const out = await analyzePhoto(new Blob(["fish"]), async (b64) => {
      sent = b64;
      return result;
    });
    expect(sent).toBe(btoa("fish"));
    expect(out).toBe(result);
  });

  it("analyzePhoto rejects when the diagnosis fails, so the screen can show the error", async () => {
    await expect(
      analyzePhoto(new Blob(["fish"]), async () => {
        throw new Error("Failed to diagnose fish: Ollama is not running");
      }),
    ).rejects.toThrow("Ollama is not running");
  });

  it("analyzePhoto encodes a photo larger than one chunk correctly", async () => {
    const bytes = new Uint8Array(70000).map((_, i) => i % 256);
    let sent = "";
    await analyzePhoto(new Blob([bytes]), async (b64) => {
      sent = b64;
      return { condition: "", confidence: 0, treatmentSteps: [] };
    });
    expect(Uint8Array.from(atob(sent), (c) => c.charCodeAt(0))).toEqual(bytes);
  });
});
