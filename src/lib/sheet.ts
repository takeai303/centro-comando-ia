// Leitura/exportação de planilhas no navegador (CSV e Excel) usando SheetJS, carregado só quando usado.
/* eslint-disable @typescript-eslint/no-explicit-any */

export type Sheet = { headers: string[]; rows: unknown[][] };

function detectDelimiter(text: string) {
  const line = text.split(/\r?\n/).find((l) => l.trim()) ?? "";
  const counts = [";", ",", "\t", "|"].map((d) => [d, line.split(d).length] as const).sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 1 ? counts[0][0] : ",";
}

export async function readSheetFile(file: File): Promise<Sheet> {
  const XLSX = await import("xlsx");
  let wb;
  if (/\.(csv|txt)$/i.test(file.name) || file.type.includes("csv") || file.type === "text/plain") {
    let text = await file.text();
    if (text.includes("�")) text = new TextDecoder("windows-1252").decode(await file.arrayBuffer()); // CSV salvo no Excel (ANSI)
    wb = XLSX.read(text, { type: "string", FS: detectDelimiter(text), raw: true });
  } else {
    wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  }
  const ws = wb.Sheets[wb.SheetNames[0]];
  const all: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" }) as unknown[][];
  const norm = all.map((r) => r.map((c) => (c instanceof Date ? c.toISOString() : c)));
  // Cabeçalho = primeira linha (entre as 10 primeiras) com 2+ textos
  const hi = Math.max(0, norm.slice(0, 10).findIndex((r) => r.filter((c) => typeof c === "string" && c.trim() && !/^[\d.,R$\s/-]+$/.test(c)).length >= 2));
  const headers = (norm[hi] ?? []).map((h, i) => String(h ?? "").trim() || `Coluna ${i + 1}`);
  const rows = norm.slice(hi + 1).filter((r) => r.some((c) => String(c ?? "").trim()));
  return { headers, rows };
}

// Adivinha qual coluna corresponde a cada campo pelo nome do cabeçalho
export function guessColumn(headers: string[], patterns: RegExp[], avoid: number[] = []) {
  const n = headers.map((h) => h.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""));
  for (const p of patterns) {
    const i = n.findIndex((h, idx) => p.test(h) && !avoid.includes(idx));
    if (i !== -1) return i;
  }
  return -1;
}

export async function exportSheet(rows: Record<string, unknown>[], filename: string, format: "xlsx" | "csv" = "xlsx") {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.json_to_sheet(rows);
  if (format === "csv") {
    const csv = "﻿" + XLSX.utils.sheet_to_csv(ws, { FS: ";" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = filename.replace(/\.\w+$/, "") + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return;
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Dados");
  XLSX.writeFile(wb, filename.replace(/\.\w+$/, "") + ".xlsx");
}
