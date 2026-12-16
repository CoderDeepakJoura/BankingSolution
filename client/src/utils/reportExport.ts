import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx-js-style";

// ─── Types ────────────────────────────────────────────────────────────────────

export type RowStyle =
  | "normal"    // plain data row
  | "info"      // report details block rendered above the table in PDF
  | "group"     // account-type group header (blue)
  | "date"      // date sub-header (yellow)
  | "ob"        // opening balance (red tint)
  | "cb"        // closing balance (green tint)
  | "subtotal"  // group subtotal
  | "total";    // grand total (dark)

export interface ExportColumn {
  header: string;
  /** Fractional share of table width for PDF (e.g. 0.05). Leave undefined for auto. */
  widthRatio?: number;
  align?: "left" | "center" | "right";
}

export interface ExportRow {
  style?: RowStyle;
  cells: string[];
  /** If set, first N cells are merged into one spanning cell (PDF only). */
  spanFirst?: number;
}

export interface ReportMeta {
  /** Primary heading — usually branch/society name */
  title: string;
  /** Secondary heading — address etc. */
  subtitle?: string;
  /** Report name line — e.g. "Trading Account" */
  reportTitle: string;
  /** Filter summary line — e.g. "Period: 01-04-2026 to 14-12-2026  |  Location: All  |  Valuation: FIFO" */
  filterSummary?: string;
  /** File name without extension */
  fileName: string;
  landscape?: boolean;
  /** Paper size — defaults to "a4". Use "a3" for very wide reports (16+ columns). */
  paperSize?: "a4" | "a3";
}

export interface ExportConfig {
  meta: ReportMeta;
  columns: ExportColumn[];
  rows: ExportRow[];
}

// ─── PDF ──────────────────────────────────────────────────────────────────────

const PDF_STYLES: Record<
  RowStyle,
  { fillColor: [number, number, number]; textColor: [number, number, number]; fontStyle: "normal" | "bold" }
> = {
  normal:   { fillColor: [255, 255, 255], textColor: [0, 0, 0],       fontStyle: "normal" },
  info:     { fillColor: [219, 234, 254], textColor: [30, 64, 175],    fontStyle: "bold"   },
  group:    { fillColor: [219, 234, 254], textColor: [30, 64, 175],    fontStyle: "bold"   },
  date:     { fillColor: [254, 252, 232], textColor: [133, 77, 14],    fontStyle: "bold"   },
  ob:       { fillColor: [254, 242, 242], textColor: [185, 28, 28],    fontStyle: "bold"   },
  cb:       { fillColor: [240, 253, 244], textColor: [22, 101, 52],    fontStyle: "bold"   },
  subtotal: { fillColor: [243, 244, 246], textColor: [55, 65, 81],     fontStyle: "bold"   },
  total:    { fillColor: [229, 231, 235], textColor: [17, 24, 39],     fontStyle: "bold"   },
};

const parseInfoPairs = (infoRows: ExportRow[]): { label: string; value: string }[] =>
  infoRows
    .flatMap((row) => row.cells.flatMap((cell) => cell.split("|")))
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const sep = part.indexOf(":");
      if (sep === -1) return { label: "Detail", value: part };
      return {
        label: part.slice(0, sep).trim(),
        value: part.slice(sep + 1).trim(),
      };
    })
    .filter(({ value }) => value.length > 0);

const buildInfoGridRows = (
  pairs: { label: string; value: string }[],
  pairColumns: number
): string[][] => {
  const rows: string[][] = [];
  for (let i = 0; i < pairs.length; i += pairColumns) {
    const row: string[] = [];
    pairs.slice(i, i + pairColumns).forEach(({ label, value }) => {
      row.push(label, value);
    });
    while (row.length < pairColumns * 2) row.push("");
    rows.push(row);
  }
  return rows;
};

export function exportToPdf(config: ExportConfig): void {
  const { meta, columns, rows } = config;
  const orientation = meta.landscape ? "landscape" : "portrait";
  const doc = new jsPDF({ orientation, unit: "mm", format: meta.paperSize ?? "a4" });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 10;

  // ── Light header ─────────────────────────────────────────────────────────
  const hasSubtitle = !!meta.subtitle;
  const hasFilter  = !!meta.filterSummary;
  const bannerH = hasSubtitle ? (hasFilter ? 42 : 32) : (hasFilter ? 32 : 24);

  // White/light background
  doc.setFillColor(249, 250, 251); // gray-50
  doc.rect(0, 0, pageWidth, bannerH, "F");

  // Line 1 — society / branch name (slate-900, large bold)
  doc.setTextColor(15, 23, 42); // slate-950
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(meta.title.toUpperCase(), pageWidth / 2, hasSubtitle ? 10 : 9, { align: "center" });

  // Line 2 — address (slate-500, small, only if present)
  if (hasSubtitle) {
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(meta.subtitle!, pageWidth / 2, 17, { align: "center" });
  }

  // Line 3 — report title (slate-700, slightly larger bold)
  const reportTitleY = hasSubtitle ? 25 : 17;
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 65, 85); // slate-700
  doc.text(meta.reportTitle, pageWidth / 2, reportTitleY, { align: "center" });

  // Line 4 — filter summary (slate-500, small, only if present)
  if (hasFilter) {
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(meta.filterSummary!, pageWidth / 2, reportTitleY + 8, { align: "center" });
  }

  // Thin bottom border on header
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.4);
  doc.line(margin, bannerH, pageWidth - margin, bannerH);

  doc.setTextColor(0, 0, 0);
  let y = bannerH + 4;

  const tableRows = rows.filter((row) => row.style !== "info");
  const infoRows = rows.filter((row) => row.style === "info");

  if (infoRows.length > 0) {
    const infoPairs = parseInfoPairs(infoRows);
    const pairColumns = meta.landscape ? 3 : 2;
    const infoBody = buildInfoGridRows(infoPairs, pairColumns);
    const labelWidth = (pageWidth - margin * 2) * (meta.landscape ? 0.105 : 0.15);
    const valueWidth = ((pageWidth - margin * 2) - labelWidth * pairColumns) / pairColumns;
    const infoColumnStyles: Record<number, { cellWidth: number }> = {};

    for (let i = 0; i < pairColumns; i++) {
      infoColumnStyles[i * 2] = { cellWidth: labelWidth };
      infoColumnStyles[i * 2 + 1] = { cellWidth: valueWidth };
    }

    autoTable(doc, {
      startY: y,
      body: infoBody,
      margin: { left: margin, right: margin },
      theme: "grid",
      columnStyles: infoColumnStyles,
      styles: {
        cellPadding: { top: 1.4, right: 1.8, bottom: 1.4, left: 1.8 },
        fontSize: 7.5,
        lineColor: [203, 213, 225],
        lineWidth: 0.15,
        overflow: "linebreak",
        valign: "middle",
      },
      didParseCell: (data) => {
        const isLabel = data.column.index % 2 === 0;
        data.cell.styles.fillColor = isLabel ? [241, 245, 249] : [255, 255, 255];
        data.cell.styles.textColor = isLabel ? [100, 116, 139] : [15, 23, 42];
        data.cell.styles.fontStyle = isLabel ? "bold" : "normal";
      },
    });

    y = ((doc as any).lastAutoTable?.finalY ?? y) + 4;
  }

  // Build autoTable body
  let normalRowIdx = 0;
  const body: Parameters<typeof autoTable>[1]["body"] = tableRows.map((row) => {
    const isNormal = !row.style || row.style === "normal";
    const style = PDF_STYLES[row.style ?? "normal"];
    let fillColor: [number, number, number] = style.fillColor;
    if (isNormal) {
      fillColor = normalRowIdx % 2 === 0 ? [255, 255, 255] : [248, 250, 252];
      normalRowIdx++;
    }

    if (row.spanFirst && row.spanFirst > 1) {
      const merged = row.cells.slice(0, row.spanFirst).join(" ").trim() || row.cells[0];
      const rest = row.cells.slice(row.spanFirst);
      return [
        {
          content: merged,
          colSpan: row.spanFirst,
          styles: {
            halign: "center" as const,
            fillColor,
            textColor: style.textColor,
            fontStyle: style.fontStyle,
            fontSize: 8,
          },
        },
        ...rest.map((cell, ci) => ({
          content: cell,
          styles: {
            halign: (columns[row.spanFirst! + ci]?.align ?? "left") as "left" | "center" | "right",
            fillColor,
            textColor: style.textColor,
            fontStyle: style.fontStyle,
            fontSize: 8,
          },
        })),
      ];
    }

    return row.cells.map((cell, ci) => ({
      content: cell,
      styles: {
        halign: (columns[ci]?.align ?? "left") as "left" | "center" | "right",
        fillColor,
        textColor: style.textColor,
        fontStyle: style.fontStyle,
        fontSize: 8,
      },
    }));
  });

  // Column widths
  const usable = pageWidth - margin * 2;
  const columnStyles: Record<number, { cellWidth: number }> = {};
  columns.forEach((col, i) => {
    if (col.widthRatio !== undefined) {
      columnStyles[i] = { cellWidth: usable * col.widthRatio };
    }
  });

  autoTable(doc, {
    startY: y,
    head: [columns.map((c) => c.header)],
    body,
    margin: { left: margin, right: margin },
    columnStyles,
    headStyles: {
      fillColor: [241, 245, 249], // slate-100
      textColor: [30, 41, 59],    // slate-800
      fontStyle: "bold",
      halign: "center",
      fontSize: 8,
      cellPadding: 2,
      lineColor: [203, 213, 225], // slate-300
      lineWidth: 0.3,
    },
    styles: { cellPadding: 1.5, fontSize: 8, overflow: "linebreak" },
    didDrawPage: (data) => {
      const pageH = doc.internal.pageSize.getHeight();
      const pageCount = (doc as any).internal.getNumberOfPages();
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.line(margin, pageH - 10, pageWidth - margin, pageH - 10);
      doc.setFontSize(7);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - margin,
        pageH - 5,
        { align: "right" }
      );
      doc.text(
        `Generated: ${new Date().toLocaleDateString("en-IN")}`,
        margin,
        pageH - 5,
        { align: "left" }
      );
      doc.setTextColor(0, 0, 0);
    },
  });

  doc.save(`${meta.fileName}.pdf`);
}

// ─── Excel ────────────────────────────────────────────────────────────────────

type XlRowStyle = RowStyle | "title" | "subtitle" | "reportTitle" | "filterSummary" | "header" | "blank";

const XL_THIN   = { style: "thin"   as const, color: { rgb: "CBD5E1" } };
const XL_MEDIUM = { style: "medium" as const, color: { rgb: "94A3B8" } };
const XL_THICK  = { style: "medium" as const, color: { rgb: "475569" } };

const borderAll   = { top: XL_THIN, bottom: XL_THIN, left: XL_THIN, right: XL_THIN };
const borderThick = { top: XL_THICK, bottom: XL_THICK, left: XL_THICK, right: XL_THICK };
const borderTopMedium = { top: XL_MEDIUM, bottom: XL_THIN, left: XL_THIN, right: XL_THIN };

export function exportToExcel(config: ExportConfig): void {
  const { meta, columns, rows } = config;

  const wsData: (string | number)[][] = [];
  const rowStyles: XlRowStyle[] = [];
  const rowHeightsPx: number[] = [];
  const columnCount = Math.max(columns.length, 1);
  const merges: XLSX.Range[] = [];

  const mergeAcross = (rowIndex: number) => {
    if (columnCount > 1)
      merges.push({ s: { r: rowIndex, c: 0 }, e: { r: rowIndex, c: columnCount - 1 } });
  };

  const pushRow = (
    values: (string | number)[],
    style: XlRowStyle,
    merge = false,
    hpx = 16,
  ) => {
    const rowIndex = wsData.length;
    wsData.push(values);
    rowStyles.push(style);
    rowHeightsPx.push(hpx);
    if (merge) mergeAcross(rowIndex);
    return rowIndex;
  };

  // ── Header band ──────────────────────────────────────────────────────────
  pushRow([meta.title],       "title",       true, 28);
  if (meta.subtitle) pushRow([meta.subtitle], "subtitle", true, 18);
  pushRow([meta.reportTitle], "reportTitle", true, 22);
  if (meta.filterSummary) pushRow([meta.filterSummary], "filterSummary", true, 17);
  pushRow([], "blank", false, 6);

  // ── Info / filter detail rows ─────────────────────────────────────────────
  const infoRows = rows.filter((row) => row.style === "info");
  if (infoRows.length > 0) {
    const infoPairs = parseInfoPairs(infoRows);
    const pairCols = Math.max(1, Math.min(meta.landscape ? 3 : 2, Math.floor(columnCount / 2) || 1));
    buildInfoGridRows(infoPairs, pairCols).forEach((row) => pushRow(row, "info", false, 15));
    pushRow([], "blank", false, 6);
  }

  // ── Column headers ────────────────────────────────────────────────────────
  const headerRowIndex = pushRow(columns.map((c) => c.header), "header", false, 20);

  // ── Data rows ─────────────────────────────────────────────────────────────
  rows.filter((row) => row.style !== "info").forEach((row) => {
    const hpx =
      row.style === "total" ? 19 :
      row.style === "subtotal" || row.style === "group" ? 17 : 15;
    if (row.spanFirst && row.spanFirst > 1) {
      const label = row.cells.slice(0, row.spanFirst).join(" ").trim() || row.cells[0];
      const rest  = row.cells.slice(row.spanFirst);
      pushRow([label, ...Array(row.spanFirst - 1).fill(""), ...rest], row.style ?? "normal", false, hpx);
    } else {
      pushRow(row.cells, row.style ?? "normal", false, hpx);
    }
  });

  // ── Build worksheet ───────────────────────────────────────────────────────
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  ws["!cols"]   = columns.map((col) => ({
    wch: col.widthRatio ? Math.max(10, Math.round(col.widthRatio * 130)) : 18,
  }));
  ws["!merges"] = merges;
  ws["!rows"]   = rowHeightsPx.map((hpx) => ({ hpx }));
  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { r: headerRowIndex, c: 0 },
      e: { r: Math.max(headerRowIndex, wsData.length - 1), c: columnCount - 1 },
    }),
  };

  // Col alignment lookup
  const colAlign: ("left" | "center" | "right")[] = columns.map((c) => c.align ?? "left");

  // ── Style definitions ─────────────────────────────────────────────────────
  const xlStyles: Record<XlRowStyle, (ci: number, normalIdx: number) => any> = {
    blank: () => ({}),

    title: () => ({
      fill: { fgColor: { rgb: "0F172A" } },          // slate-950
      font: { bold: true, sz: 16, color: { rgb: "FFFFFF" } },
      alignment: { horizontal: "center", vertical: "center" },
    }),
    subtitle: () => ({
      fill: { fgColor: { rgb: "1E293B" } },           // slate-800
      font: { sz: 9, color: { rgb: "94A3B8" } },      // slate-400
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
    }),
    reportTitle: () => ({
      fill: { fgColor: { rgb: "1D4ED8" } },           // blue-700
      font: { bold: true, sz: 12, color: { rgb: "FFFFFF" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
    }),
    filterSummary: () => ({
      fill: { fgColor: { rgb: "EFF6FF" } },           // blue-50
      font: { italic: true, sz: 9, color: { rgb: "1E40AF" } }, // blue-800
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
    }),
    header: () => ({
      fill: { fgColor: { rgb: "334155" } },           // slate-700
      font: { bold: true, sz: 9, color: { rgb: "FFFFFF" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: borderThick,
    }),

    normal: (ci, ni) => ({
      fill: { fgColor: { rgb: ni % 2 === 0 ? "FFFFFF" : "F8FAFC" } },
      font: { sz: 9, color: { rgb: "0F172A" } },
      alignment: { horizontal: colAlign[ci] ?? "left", vertical: "center" },
      border: borderAll,
    }),
    info: () => ({
      fill: { fgColor: { rgb: "EFF6FF" } },
      font: { bold: true, sz: 9, color: { rgb: "1E40AF" } },
      alignment: { vertical: "center", wrapText: true },
      border: borderAll,
    }),
    group: () => ({
      fill: { fgColor: { rgb: "DBEAFE" } },
      font: { bold: true, sz: 9, color: { rgb: "1E40AF" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: borderAll,
    }),
    date: () => ({
      fill: { fgColor: { rgb: "FEF3C7" } },
      font: { bold: true, sz: 9, color: { rgb: "92400E" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: borderAll,
    }),
    ob: (ci) => ({
      fill: { fgColor: { rgb: "FEE2E2" } },
      font: { bold: true, sz: 9, color: { rgb: "B91C1C" } },
      alignment: { horizontal: colAlign[ci] ?? "left", vertical: "center" },
      border: borderAll,
    }),
    cb: (ci) => ({
      fill: { fgColor: { rgb: "DCFCE7" } },
      font: { bold: true, sz: 9, color: { rgb: "166534" } },
      alignment: { horizontal: colAlign[ci] ?? "left", vertical: "center" },
      border: borderAll,
    }),
    subtotal: (ci) => ({
      fill: { fgColor: { rgb: "E2E8F0" } },           // slate-200
      font: { bold: true, sz: 9, color: { rgb: "334155" } },
      alignment: { horizontal: colAlign[ci] ?? "left", vertical: "center" },
      border: borderTopMedium,
    }),
    total: (ci) => ({
      fill: { fgColor: { rgb: "0F172A" } },           // slate-950 — inverted grand total
      font: { bold: true, sz: 9, color: { rgb: "FFFFFF" } },
      alignment: { horizontal: colAlign[ci] ?? "left", vertical: "center" },
      border: borderThick,
    }),
  };

  // ── Apply styles ──────────────────────────────────────────────────────────
  let normalRowIdx = 0;
  rowStyles.forEach((styleName, rowIndex) => {
    if (styleName === "blank") return;
    const styleFn = xlStyles[styleName] ?? xlStyles.normal;
    for (let ci = 0; ci < columnCount; ci++) {
      const addr = XLSX.utils.encode_cell({ r: rowIndex, c: ci });
      if (!ws[addr]) ws[addr] = { t: "s", v: "" };
      ws[addr].s = styleFn(ci, normalRowIdx);
    }
    if (styleName === "normal") normalRowIdx++;
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Report");
  XLSX.writeFile(wb, `${meta.fileName}.xlsx`);
}
