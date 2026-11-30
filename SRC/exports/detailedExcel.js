// Detailed Quotation as an Excel file (v2.2.0) — an internal working file, built from scratch
// (no template). Same figures as the Detailed PDF/CSV; laid out for reading on screen.
import ExcelJS from "exceljs";
import { applyRounding, calcUnitPrice, factorSummary, fmtFactor, itemFactors, ssUnitPrice } from "../lib/quote.js";

const COLS = [
  { key: "num",   header: "#",                width: 6  },
  { key: "model", header: "Model No",         width: 20 },
  { key: "brand", header: "Brand",            width: 14 },
  { key: "desc",  header: "Description",      width: 55 },
  { key: "notes", header: "Notes (internal)", width: 24 },
  { key: "glp",   header: "GLP Unit (USD)",   width: 13 },
  { key: "local", header: "Local Unit (USD)", width: 13 },
  { key: "fact",  header: "Factor",           width: 13 },
  { key: "unit",  header: "Unit Price",       width: 14 },
  { key: "qty",   header: "Qty",              width: 9  },
  { key: "total", header: "Total",            width: 16 },
];
const NC = COLS.length;
const col = k => COLS.findIndex(c => c.key === k) + 1;

const RED = "FFC0392B", DARK = "FF2D3436", GREY_TXT = "FF7F8C8D", BLUE = "FF1D4ED8", PURPLE = "FF5B21B6";
const fill = argb => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const thin = { style: "thin", color: { argb: "FFD9D9D9" } };
const BOX = { top: thin, left: thin, bottom: thin, right: thin };

export async function generateDetailedExcel(project, rev) {
  rev = { ...(rev.data || {}), ...rev };
  const curr = rev.currency || "USD", rnd = rev.roundUp, rate = rev.conversionRate || 1;
  const bF = rev.brandFactors, lF = rev.localFactor;
  const unitOf = it => applyRounding(calcUnitPrice(it, bF, lF), rnd, rate);
  const moneyFmt = rnd ? "#,##0" : "#,##0.00";
  const usdFmt = "#,##0.00";

  const wb = new ExcelJS.Workbook();
  wb.creator = "MSCC Quotation System";
  const ws = wb.addWorksheet("Detailed Quotation", {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0,
                 margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } },
    headerFooter: { oddFooter: "&L&8Detailed Quotation — INTERNAL USE ONLY&R&8Page &P of &N" },
  });
  ws.columns = COLS.map(c => ({ key: c.key, width: c.width }));

  const lastCol = String.fromCharCode(64 + NC);
  const mergeRow = r => ws.mergeCells(`A${r}:${lastCol}${r}`);

  // ── Title + project details ───────────────────────────────────────────────
  let r = 1;
  ws.getCell(`A${r}`).value = `Detailed Quotation — ${project.projectName || ""}`;
  mergeRow(r);
  Object.assign(ws.getCell(`A${r}`), { font: { bold: true, size: 16, color: { argb: "FFFFFFFF" } }, fill: fill(DARK),
    alignment: { vertical: "middle", indent: 1 } });
  ws.getRow(r).height = 30;
  r++;
  ws.getCell(`A${r}`).value = "INTERNAL USE ONLY — do not send to clients";
  mergeRow(r);
  Object.assign(ws.getCell(`A${r}`), { font: { bold: true, size: 10, color: { argb: "FFFFFFFF" } }, fill: fill(RED),
    alignment: { vertical: "middle", indent: 1 } });
  r += 2;

  const info = [
    ["Client", project.client], ["Code", rev.code], ["Date", rev.date],
    ["Engineer", project.engineerName], ["System", project.systemType], ["Ref No", project.refNumber],
    ["Currency", curr === "USD" ? "USD" : `${curr} (1 USD = ${rate} ${curr})`],
    ["Prices", rnd ? "Rounded up to whole numbers" : "2 decimals"],
  ].filter(([, v]) => v !== undefined && v !== null && v !== "");
  // two label/value pairs per row: label B, value C–D · label E, value F–H
  for (let i = 0; i < info.length; i += 2) {
    const put = (labelCol, valFrom, valTo, pair) => {
      if (!pair) return;
      const l = ws.getCell(`${labelCol}${r}`);
      l.value = pair[0]; l.font = { bold: true, color: { argb: GREY_TXT }, size: 10 };
      ws.mergeCells(`${valFrom}${r}:${valTo}${r}`);
      const v = ws.getCell(`${valFrom}${r}`);
      v.value = String(pair[1]); v.font = { size: 11 }; v.alignment = { horizontal: "left" };
    };
    put("B", "C", "D", info[i]);
    put("E", "F", "H", info[i + 1]);
    r++;
  }
  r++;

  // ── Item table ────────────────────────────────────────────────────────────
  const headRow = r;
  const hr = ws.getRow(r);
  COLS.forEach((c, i) => {
    const cell = hr.getCell(i + 1);
    cell.value = c.key === "unit" || c.key === "total" ? `${c.header} (${curr})` : c.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = fill(RED);
    cell.border = BOX;
    cell.alignment = { vertical: "middle", wrapText: true,
      horizontal: ["glp", "local", "unit", "total"].includes(c.key) ? "right" : ["num", "qty", "fact"].includes(c.key) ? "center" : "left" };
  });
  hr.height = 30;
  r++;

  const styleRow = (row, { bg, italic, bold, color, size } = {}) => {
    for (let i = 1; i <= NC; i++) {
      const c = row.getCell(i);
      c.border = BOX;
      if (bg) c.fill = fill(bg);
      const k = COLS[i - 1].key;
      const argb = k === "notes" ? "FFEA580C" : color;
      c.font = { italic: !!italic, bold: !!bold, size: size || 10, color: argb ? { argb } : undefined };
      c.alignment = { vertical: "top", wrapText: ["desc", "notes", "model"].includes(k),
        horizontal: ["glp", "local", "unit", "total"].includes(k) ? "right" : ["num", "qty", "fact"].includes(k) ? "center" : "left" };
      if (k === "glp" || k === "local") c.numFmt = usdFmt;
      if (k === "unit" || k === "total") c.numFmt = moneyFmt;
    }
  };
  const factorCell = (cell, it) => {
    const f = itemFactors(it, bF, lF);
    cell.value = `×${fmtFactor(f.bf)}${it.local ? `  L×${fmtFactor(f.lf)}` : ""}${f.custom ? " ★" : ""}`;
    cell.font = { size: 10, bold: f.custom, color: { argb: f.custom ? BLUE : GREY_TXT } };
  };

  const ls = rev.lines || [];
  let supply = 0, anyCustom = false, anyOptional = false;
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i];
    if (l.type === "section") {
      const row = ws.getRow(r);
      row.getCell(1).value = l.label || "Section";
      ws.mergeCells(`A${r}:${lastCol}${r}`);
      const c = row.getCell(1);
      c.font = { bold: true, size: 11, color: { argb: RED } };
      c.fill = fill("FFFBEAEA");
      c.border = { top: { style: "medium", color: { argb: RED } }, bottom: thin };
      c.alignment = { vertical: "middle", indent: 1 };
      row.height = 20;
      r++;
      continue;
    }
    if (l.type === "subsystem") {
      const ssQty = l.qty || 1;
      const ssU = applyRounding(ssUnitPrice(l, bF, lF), rnd, rate);
      const row = ws.getRow(r);
      row.values = { num: l.rowNum || "", model: "", brand: l.brand || "",
        desc: `${l.description || "Subsystem"}\n(Subsystem — the items below are for ONE subsystem)`,
        notes: "", unit: l.optional ? null : ssU, qty: l.optional ? "Optional" : ssQty, total: l.optional ? "—" : ssU * ssQty };
      styleRow(row, { bg: l.optional ? "FFFFF8E1" : "FFEDE9FE", bold: true, color: PURPLE });
      row.getCell(col("desc")).font = { bold: true, size: 10, color: { argb: PURPLE } };
      if (l.optional) anyOptional = true; else supply += ssU * ssQty;
      r++;
      (l.children || []).forEach((c, ci) => {
        const cu = unitOf(c);
        const cr = ws.getRow(r);
        cr.values = { num: `└ ${ci + 1}`, model: c.modelNo || "", brand: c.brand || "", desc: c.description || "",
          notes: c.notes || "", glp: c.glp || 0, local: c.local || 0, unit: cu,
          qty: c.optional ? "Optional" : (c.qty || 1), total: c.optional ? "—" : cu * (c.qty || 1) };
        styleRow(cr, { bg: c.optional ? "FFFFF8E1" : "FFFAF7FF" });
        cr.getCell(col("num")).font = { size: 9, color: { argb: GREY_TXT } };
        cr.getCell(col("desc")).alignment = { vertical: "top", wrapText: true, indent: 2 };
        factorCell(cr.getCell(col("fact")), c);
        if (itemFactors(c, bF, lF).custom) anyCustom = true;
        if (c.optional) anyOptional = true;
        r++;
      });
      continue;
    }
    const grp = l.mergeGroup, isSubEntry = grp && ls[i - 1]?.mergeGroup === grp;
    const u = unitOf(l), q = l.qty || 1;
    const row = ws.getRow(r);
    row.values = { num: isSubEntry ? "" : (l.rowNum || ""), model: l.modelNo || "", brand: l.brand || "",
      desc: l.description || "", notes: l.notes || "", glp: l.glp || 0, local: l.local || 0, unit: u,
      qty: l.optional ? "Optional" : q, total: l.optional ? "—" : u * q };
    styleRow(row, { bg: l.optional ? "FFFFF8E1" : undefined });
    row.getCell(col("num")).font = { bold: true, size: 10 };
    row.getCell(col("total")).font = { bold: true, size: 10 };
    factorCell(row.getCell(col("fact")), l);
    if (itemFactors(l, bF, lF).custom) anyCustom = true;
    if (l.optional) anyOptional = true; else supply += u * q;
    r++;
  }

  // ── Totals ────────────────────────────────────────────────────────────────
  r++;
  const tc = rev.tcEnabled ? applyRounding(rev.tcBaseUSD || 0, rnd, rate) : 0;
  const inst = rev.installEnabled ? applyRounding(rev.installValue || 0, rnd, rate) : 0;
  const extras = (rev.extras || []).map(e => ({ label: e.label || "Extra", v: applyRounding(parseFloat(e.value) || 0, rnd, rate) }));
  const grand = supply + tc + inst + extras.reduce((s, e) => s + e.v, 0);
  const totLine = (label, value, strong) => {
    const lc = col("unit"), vc = col("total");
    ws.mergeCells(r, lc, r, vc - 1);
    const L = ws.getCell(r, lc), V = ws.getCell(r, vc);
    L.value = label; V.value = value;
    L.alignment = { horizontal: "right", vertical: "middle" };
    V.alignment = { horizontal: "right", vertical: "middle" };
    if (typeof value === "number") V.numFmt = moneyFmt;
    const f = strong ? { bold: true, size: 13, color: { argb: "FFFFFFFF" } } : { bold: true, size: 11 };
    L.font = f; V.font = f;
    if (strong) { L.fill = fill(RED); V.fill = fill(RED); ws.getRow(r).height = 24; }
    else { L.fill = fill("FFF4F4F4"); V.fill = fill("FFF4F4F4"); }
    L.border = BOX; V.border = BOX;
    r++;
  };
  totLine("Total for supply", supply);
  if (rev.tcEnabled) totLine("T&C", tc);
  if (rev.installEnabled) totLine("Installation", inst);
  extras.forEach(e => totLine(e.label, e.v));
  totLine(`Grand Total (${curr})`, grand, true);
  if (rev.gtAfterDiscountEnabled && rev.gtAfterDiscount) totLine("Grand Total after discount", rev.gtAfterDiscount);

  // ── Brand summary ─────────────────────────────────────────────────────────
  r += 2;
  ws.getCell(r, 4).value = "Brand Summary";
  ws.getCell(r, 4).font = { bold: true, size: 13, color: { argb: DARK } };
  r++;
  const sHead = ["Brand / Source", "Total (USD)", "Factor", `After Factor (${curr})`];
  const sCols = [4, 5, 6, 7]; // D (wide, for the name) … G
  sHead.forEach((h, i) => {
    const c = ws.getCell(r, sCols[i]);
    c.value = h; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = fill("FF555555"); c.border = BOX;
    c.alignment = { horizontal: i === 0 ? "left" : i === 2 ? "center" : "right", vertical: "middle", wrapText: true };
  });
  ws.getRow(r).height = 30;
  r++;
  const fs = factorSummary(ls, bF, lF);
  const sRow = (name, usd, factor, custom, after, opts = {}) => {
    const vals = [name, usd, `×${fmtFactor(factor)}${custom ? " ★" : ""}`, after];
    vals.forEach((v, i) => {
      const c = ws.getCell(r, sCols[i]);
      c.value = v; c.border = BOX;
      c.alignment = { horizontal: i === 0 ? "left" : i === 2 ? "center" : "right" };
      if (i === 1) c.numFmt = usdFmt;
      if (i === 3) c.numFmt = moneyFmt;
      c.font = { size: 10, bold: !!opts.bold, italic: !!opts.italic, color: i === 2 && custom ? { argb: BLUE } : undefined };
      if (opts.bg) c.fill = fill(opts.bg);
    });
    r++;
  };
  let tUsd = 0, tAfter = 0;
  Object.entries(fs.brands).filter(([, v]) => v.glp > 0).sort((a, b) => b[1].glp - a[1].glp).forEach(([b, v]) => {
    const after = applyRounding(v.factored, rnd, rate);
    tUsd += v.glp; tAfter += after;
    sRow(b, v.glp, v.factor, v.custom, after);
  });
  if (fs.local.raw > 0) {
    const after = applyRounding(fs.local.factored, rnd, rate);
    tUsd += fs.local.raw; tAfter += after;
    sRow("Local", fs.local.raw, fs.local.factor, fs.local.custom, after, { italic: true, bg: "FFF0F7FF" });
  }
  const tr = r;
  [ "TOTAL", tUsd, "", tAfter ].forEach((v, i) => {
    const c = ws.getCell(tr, sCols[i]);
    c.value = v; c.border = BOX; c.fill = fill("FFE8E8E8"); c.font = { bold: true, size: 11 };
    c.alignment = { horizontal: i === 0 ? "left" : "right" };
    if (i === 1) c.numFmt = usdFmt;
    if (i === 3) c.numFmt = moneyFmt;
  });
  r += 2;

  // ── Notes ─────────────────────────────────────────────────────────────────
  const note = t => { ws.getCell(r, 4).value = t; ws.getCell(r, 4).font = { size: 9, italic: true, color: { argb: GREY_TXT } }; r++; };
  note("Unit price = GLP × brand factor + Local × local factor, converted to the quotation currency" + (rnd ? " and rounded up." : "."));
  note("Brand summary factor = Σ(GLP × qty × factor) ÷ Σ(GLP × qty). Subsystem items count × the subsystem qty.");
  if (anyCustom) note("★ (blue) = item with its own custom factor.");
  if (anyOptional) note("Optional items (yellow) are not included in the totals.");

  // freeze the item header; repeat it on every printed page
  ws.views = [{ state: "frozen", ySplit: headRow, showGridLines: false }];
  ws.pageSetup.printTitlesRow = `${headRow}:${headRow}`;

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `DetailedQuotation_${(rev.code || project.projectName || "export").replace(/[\\/:*?"<>|#]/g, "_")}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
