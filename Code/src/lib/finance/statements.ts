export interface StatementLine {
  date_iso: string;
  description: string;
  amount: number;
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const first = src.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = first.split(";").length > first.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (src[i + 1] === '"') field += src[++i];
      else quoted = false;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      rows.push([...row, field]);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) rows.push([...row, field]);
  return rows;
}

function readDate(text: string): string | null {
  const s = text.trim();
  const uk = /^(\d{1,2})([/-])(\d{1,2})\2(\d{4})$/.exec(s);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  const parts = uk ? [uk[4], uk[3], uk[1]] : iso ? [iso[1], iso[2], iso[3]] : null;
  if (!parts) return null;
  const [y, m, d] = parts.map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

function readAmount(text: string): number | null {
  let s = text.replace(/[£$€,\s]/g, "");
  const bracketed = /^\(.*\)$/.test(s);
  if (bracketed) s = s.slice(1, -1);
  s = s.replace(/^\+/, "");
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return bracketed ? -Math.abs(Number(s)) : Number(s);
}

export function mapStatement(rows: string[][]): StatementLine[] {
  const [header, ...body] = rows;
  if (!header) return [];
  const names = header.map((h) => h.toLowerCase().trim());
  const taken = new Set<number>();
  const column = (...words: string[]): number => {
    for (const word of words) {
      const i = names.findIndex((n, at) => !taken.has(at) && n.includes(word));
      if (i >= 0) {
        taken.add(i);
        return i;
      }
    }
    return -1;
  };
  const date = column("date");
  const out = column("paid out", "debit", "money out", "withdrawal");
  const into = column("paid in", "credit", "money in", "deposit");
  const amount = column("amount", "value");
  const description = column("details", "description", "memo", "narrative", "reference", "payee", "name");
  if (date < 0 || (amount < 0 && out < 0 && into < 0)) return [];

  const lines: StatementLine[] = [];
  for (const row of body) {
    const date_iso = readDate(row[date] ?? "");
    let value = readAmount(row[amount] ?? "");
    if (value === null) {
      const paid = readAmount(row[out] ?? "");
      const received = readAmount(row[into] ?? "");
      if (paid !== null || received !== null) value = Math.abs(received ?? 0) - Math.abs(paid ?? 0);
    }
    if (date_iso === null || value === null) continue;
    lines.push({ date_iso, description: (row[description] ?? "").trim(), amount: value });
  }
  return lines;
}

export function lineHash(line: StatementLine): string {
  const description = line.description.toLowerCase().replace(/\s+/g, " ").trim();
  return `${line.date_iso}|${line.amount.toFixed(2)}|${description}`;
}
