import { describe, it, expect } from "vitest";
import { readXlsx } from "./xlsx";

async function deflate(text: string): Promise<Uint8Array> {
  const stream = new Response(text).body!.pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const le = (value: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (value >>> (8 * i)) & 0xff);

async function deflatedZip(files: [string, string][]): Promise<Uint8Array> {
  const local: number[] = [];
  const central: number[] = [];
  for (const [path, text] of files) {
    const name = [...new TextEncoder().encode(path)];
    const data = await deflate(text);
    const common = [
      ...le(20, 2), ...le(0, 2), ...le(8, 2), ...le(0, 8), ...le(data.length, 4), ...le(text.length, 4),
      ...le(name.length, 2), ...le(0, 2),
    ];
    central.push(...le(0x02014b50, 4), ...le(20, 2), ...common, ...le(0, 10), ...le(local.length, 4), ...name);
    local.push(...le(0x04034b50, 4), ...common, ...name, ...data);
  }
  const end = [
    ...le(0x06054b50, 4), ...le(0, 4), ...le(files.length, 2), ...le(files.length, 2),
    ...le(central.length, 4), ...le(local.length, 4), ...le(0, 2),
  ];
  return new Uint8Array([...local, ...central, ...end]);
}

describe("readXlsx", () => {
  it("reads deflated entries, shared strings and cells with gaps", async () => {
    const bytes = await deflatedZip([
      ["xl/sharedStrings.xml", '<sst><si><t>Date</t></si><si><r><t>Pets </t></r><r><t xml:space="preserve">&amp; fish</t></r></si></sst>'],
      ["xl/worksheets/sheet1.xml", '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" s="1"/><c r="C1" t="s"><v>1</v></c></row><row r="3"><c r="B3"><v>-12.5</v></c></row></sheetData></worksheet>'],
    ]);
    expect(await readXlsx(bytes)).toEqual([["Date", "", "Pets & fish"], ["", "", ""], ["", "-12.5", ""]]);
  });
});
