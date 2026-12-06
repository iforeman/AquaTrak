import { describe, it, expect } from "vitest";
import { zip, unzip, crc32, isZip, MAX_UNZIPPED } from "./zip";

const OTHER_TOOL = "UEsDBBQAAAAIALGObV2gxY14GwAAABkAAAALAAAAc3BlY2llcy5jc3bLS8xN1SnIUMjNzOPyS83PUwhJLSlK1DHjAgBQSwMEFAAAAAgAsY5tXReEdSoQAAAAyAAAABMAAABwaWNzL25lb24tdGV0cmEuanBn+3/DK8DV3cUxxPH/kGYBAFBLAwQUAAAACACxjm1dOZz7BgYAAAAEAAAADAAAAF9fTUFDT1NYLy5feMsqzcsGAFBLAQIUAxQAAAAIALGObV2gxY14GwAAABkAAAALAAAAAAAAAAAAAACAAQAAAABzcGVjaWVzLmNzdlBLAQIUAxQAAAAIALGObV0XhHUqEAAAAMgAAAATAAAAAAAAAAAAAACAAUQAAABwaWNzL25lb24tdGV0cmEuanBnUEsBAhQDFAAAAAgAsY5tXTmc+wYGAAAABAAAAAwAAAAAAAAAAAAAAIABhQAAAF9fTUFDT1NYLy5feFBLBQYAAAAAAwADALQAAAC1AAAAAAA=";

describe("zip", () => {
  it("crc32 matches the standard check value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("round-trips stored and deflated entries with UTF-8 names", async () => {
    const enc = new TextEncoder();
    const pic = Uint8Array.from({ length: 5000 }, (_, i) => (i * 7) % 256);
    const bytes = await zip([
      { name: "aquadex.json", data: enc.encode(JSON.stringify({ a: "é".repeat(500) })), compress: true },
      { name: "images/neon-tetra/1.webp", data: pic },
      { name: "images/café/1.jpg", data: pic.slice(0, 10) },
    ]);
    expect(isZip(bytes)).toBe(true);
    const files = await unzip(bytes);
    expect([...files.keys()]).toEqual(["aquadex.json", "images/neon-tetra/1.webp", "images/café/1.jpg"]);
    expect(JSON.parse(new TextDecoder().decode(files.get("aquadex.json")))).toEqual({ a: "é".repeat(500) });
    expect(files.get("images/neon-tetra/1.webp")).toEqual(pic);
  });

  it("reads a zip made by another tool and skips macOS junk", async () => {
    const files = await unzip(Uint8Array.from(atob(OTHER_TOOL), (c) => c.charCodeAt(0)));
    expect([...files.keys()]).toEqual(["species.csv", "pics/neon-tetra.jpg"]);
    expect(new TextDecoder().decode(files.get("species.csv"))).toContain("Neon Tetra,6");
  });

  it("refuses a zip bomb: more than MAX_UNZIPPED declared, or an entry inflating past its declared size", async () => {
    const big = await zip([{ name: "a.txt", data: new Uint8Array(1000), compress: true }]);
    const lie = (bytes: Uint8Array, size: number) => {
      const b = bytes.slice();
      const v = new DataView(b.buffer);
      const cd = v.getUint32(b.length - 6, true); // central directory offset (end record)
      v.setUint32(cd + 24, size, true);
      return b;
    };
    await expect(unzip(lie(big, MAX_UNZIPPED + 1))).rejects.toThrow("unpacks to more than 400 MB");
    await expect(unzip(lie(big, 10))).rejects.toThrow("unpacks to more than it says");
    expect((await unzip(big)).get("a.txt")?.length).toBe(1000);
  });

  it("refuses something that isn't a zip", async () => {
    await expect(unzip(new TextEncoder().encode("name,ph\nx,6"))).rejects.toThrow("Not a ZIP file");
  });
});
