import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import type { PipelineResult, RepoFileEntry } from './types';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(rows: Record<string, unknown>[], filename: string): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

/**
 * Generates retail_snapshot.xlsx with the exact 9 sheets from src/report.py:
 * Snapshot, Raw, Clean (column J = Revenue), Cancellations, Issues Log, Monthly,
 * Top Products, Top Customers, Notes.
 */
export function downloadExcelWorkbook(result: PipelineResult): void {
  const wb = XLSX.utils.book_new();

  // 1. Snapshot sheet (first tab, matching wb.create_sheet('Snapshot', 0))
  const removed = result.summary.rows_before - result.summary.rows_after;
  const snapData: (string | number | null)[][] = [
    [`Retail Sales Snapshot: ${result.country}`],
    [`${result.kpis.date_from} to ${result.kpis.date_to} | Source: UCI Online Retail (public dataset)`],
    [],
    ['Total revenue', result.kpis.total_revenue, null, 'Data quality'],
    ['Orders', result.kpis.orders, null, `Rows before cleaning: ${result.summary.rows_before.toLocaleString('en-US')}`],
    ['Average order value', result.kpis.avg_order_value, null, `Rows after cleaning: ${result.summary.rows_after.toLocaleString('en-US')}`],
    [null, null, null, `Rows removed or moved: ${removed.toLocaleString('en-US')}`],
    ['Insights'],
    ...result.insights.map((text) => [`- ${text}`]),
    [],
    ['Note: For native openpyxl charts embedded directly on Snapshot, run src/main.py in Python/Colab.'],
    ['Verify Revenue in Excel with =SUM(Clean!J:J) and Raw row count with =COUNTA(Raw!A:A)-1.'],
  ];
  const wsSnap = XLSX.utils.aoa_to_sheet(snapData);
  wsSnap['!cols'] = [{ wch: 32 }, { wch: 18 }, { wch: 4 }, { wch: 38 }];
  XLSX.utils.book_append_sheet(wb, wsSnap, 'Snapshot');

  // 2. Raw sheet
  const rawSheetRows = result.raw.map((r) => ({
    InvoiceNo: r.InvoiceNo,
    StockCode: r.StockCode,
    Description: r.Description,
    Quantity: r.Quantity,
    InvoiceDate: r.InvoiceDateIso,
    UnitPrice: r.UnitPrice,
    CustomerID: r.CustomerID,
    Country: r.Country,
  }));
  const wsRaw = XLSX.utils.json_to_sheet(rawSheetRows);
  XLSX.utils.book_append_sheet(wb, wsRaw, 'Raw');

  // 3. Clean sheet — exact column order so Column J is Revenue (matches =SUM(Clean!J:J))
  const cleanSheetRows = result.work.map((r) => ({
    InvoiceNo: r.InvoiceNo,         // A
    StockCode: r.StockCode,         // B
    Description: r.Description,     // C
    Quantity: r.Quantity,           // D
    InvoiceDate: r.InvoiceDateIso,  // E
    UnitPrice: r.UnitPrice,         // F
    CustomerID: r.CustomerID,       // G
    Country: r.Country,             // H
    HasCustomerID: r.HasCustomerID, // I
    Revenue: r.Revenue,             // J
    QuantityOutlier: r.QuantityOutlier, // K
  }));
  const wsClean = XLSX.utils.json_to_sheet(cleanSheetRows);
  XLSX.utils.book_append_sheet(wb, wsClean, 'Clean');

  // 4. Cancellations sheet
  const cancelSheetRows = result.cancellations.map((r) => ({
    InvoiceNo: r.InvoiceNo,
    StockCode: r.StockCode,
    Description: r.Description,
    Quantity: r.Quantity,
    InvoiceDate: r.InvoiceDateIso,
    UnitPrice: r.UnitPrice,
    CustomerID: r.CustomerID,
    Country: r.Country,
  }));
  const wsCancel = XLSX.utils.json_to_sheet(cancelSheetRows, {
    header: ['InvoiceNo', 'StockCode', 'Description', 'Quantity', 'InvoiceDate', 'UnitPrice', 'CustomerID', 'Country'],
  });
  XLSX.utils.book_append_sheet(wb, wsCancel, 'Cancellations');

  // 5. Issues Log sheet (exact 3 stacked sections matching src/report.py)
  const issuesAoa: (string | number)[][] = [
    ['1. Data quality checks on the raw data'],
    ['Check', 'Rows', 'Percent of rows', 'Why it matters'],
    ...result.checks.map((c) => [c.Check, c.Rows, c['Percent of rows'], c['Why it matters']]),
    [],
    ['2. Cleaning rules applied'],
    ['Issue', 'Rows affected', 'Action', 'Reason'],
    ...result.log.map((l) => [l.Issue, l['Rows affected'], l.Action, l.Reason]),
    [],
    ['3. Reconciliation: do the totals match?'],
    ['Check', 'Expected', 'Actual', 'Match'],
    ...result.recon.map((r) => [r.Check, r.Expected, r.Actual, r.Match]),
  ];
  const wsIssues = XLSX.utils.aoa_to_sheet(issuesAoa);
  wsIssues['!cols'] = [{ wch: 46 }, { wch: 16 }, { wch: 30 }, { wch: 55 }];
  XLSX.utils.book_append_sheet(wb, wsIssues, 'Issues Log');

  // 6. Monthly sheet
  const wsMonthly = XLSX.utils.json_to_sheet(result.tables.monthly, {
    header: ['Month', 'Revenue'],
  });
  wsMonthly['!cols'] = [{ wch: 14 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsMonthly, 'Monthly');

  // 7. Top Products sheet
  const wsTopProd = XLSX.utils.json_to_sheet(result.tables.top_products, {
    header: ['Description', 'Revenue'],
  });
  wsTopProd['!cols'] = [{ wch: 42 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsTopProd, 'Top Products');

  // 8. Top Customers sheet
  const wsTopCust = XLSX.utils.json_to_sheet(result.tables.top_customers, {
    header: ['CustomerID', 'Revenue'],
  });
  wsTopCust['!cols'] = [{ wch: 16 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsTopCust, 'Top Customers');

  // 9. Notes sheet
  const notesRows = [
    ['Source: UCI Machine Learning Repository, Online Retail dataset (public).'],
    [`Scope: rows for ${result.country} only.`],
    ['Cleaning rules: see the Issues Log sheet (section 2).'],
    ['Limitations: customer-level results exclude rows with no CustomerID.'],
    ['Quantity outliers are flagged in the Clean sheet, not removed.'],
    ['This is a practice project on public data, not client work.'],
  ];
  const wsNotes = XLSX.utils.aoa_to_sheet(notesRows);
  wsNotes['!cols'] = [{ wch: 90 }];
  XLSX.utils.book_append_sheet(wb, wsNotes, 'Notes');

  XLSX.writeFile(wb, 'retail_snapshot.xlsx');
}

/**
 * Generates an A4 portrait one-page snapshot.pdf mirroring src/report.py: write_snapshot_pdf().
 */
export function downloadSnapshotPdf(result: PipelineResult): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'in', format: 'a4' });
  const pageW = 8.27;
  const marginX = 0.58;
  const contentW = pageW - marginX * 2;
  const navy: [number, number, number] = [18, 54, 90]; // #12365a
  const bodyDark: [number, number, number] = [15, 23, 42];
  const muted: [number, number, number] = [68, 68, 68];
  const gridLine: [number, number, number] = [215, 222, 230];

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...bodyDark);
  doc.text(`Retail Sales Snapshot: ${result.country}`, marginX, 0.72);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  const sourceNote =
    result.sourceKind === 'unit-test-fixture'
      ? 'Unit test fixture (7 rows from tests/test_pipeline.py)'
      : 'Source: UCI Online Retail (public data)';
  doc.text(`${result.kpis.date_from} to ${result.kpis.date_to}  |  ${sourceNote}`, marginX, 0.96);

  // KPI cards (matching matplotlib coords)
  const kpis: Array<[string, string]> = [
    ['Total revenue', Math.round(result.kpis.total_revenue).toLocaleString('en-US')],
    ['Orders', result.kpis.orders.toLocaleString('en-US')],
    ['Average order value', result.kpis.avg_order_value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })],
  ];
  kpis.forEach(([label, value], i) => {
    const x = marginX + i * 2.48;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(...navy);
    doc.text(value, x, 1.48);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    doc.text(label, x, 1.69);
  });

  // Chart 1: Revenue by month (line chart)
  const c1X = marginX + 0.55;
  const c1Y = 2.45;
  const c1W = contentW - 0.55;
  const c1H = 2.15;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...bodyDark);
  doc.text('Revenue by month', c1X, c1Y - 0.14);

  doc.setDrawColor(...gridLine);
  doc.setLineWidth(0.008);
  const monthly = result.tables.monthly;
  const maxM = Math.max(...monthly.map((m) => m.Revenue), 1) * 1.12;

  for (let tick = 0; tick <= 4; tick++) {
    const frac = tick / 4;
    const y = c1Y + c1H - frac * c1H;
    doc.line(c1X, y, c1X + c1W, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    const val = Math.round(frac * maxM).toLocaleString('en-US');
    doc.text(val, c1X - 0.08, y + 0.03, { align: 'right' });
  }

  doc.setDrawColor(...bodyDark);
  doc.setLineWidth(0.01);
  doc.line(c1X, c1Y, c1X, c1Y + c1H);
  doc.line(c1X, c1Y + c1H, c1X + c1W, c1Y + c1H);

  if (monthly.length > 0) {
    const pts = monthly.map((m, idx) => {
      const x = monthly.length === 1 ? c1X + c1W / 2 : c1X + (idx / (monthly.length - 1)) * c1W;
      const y = c1Y + c1H - (m.Revenue / maxM) * c1H;
      return { x, y, label: m.Month };
    });

    doc.setDrawColor(...navy);
    doc.setLineWidth(0.024);
    for (let i = 0; i < pts.length - 1; i++) {
      doc.line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    }

    doc.setFillColor(...navy);
    for (const p of pts) {
      doc.circle(p.x, p.y, 0.04, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...muted);
      doc.text(p.label, p.x, c1Y + c1H + 0.22, { align: 'center' });
    }
  }

  // Chart 2: Top 10 products by revenue (horizontal bar chart)
  const c2LabelW = 2.45;
  const c2X = marginX + c2LabelW;
  const c2Y = 5.45;
  const c2W = contentW - c2LabelW;
  const c2H = 2.7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...bodyDark);
  doc.text('Top 10 products by revenue', c2X, c2Y - 0.14);

  const prods = result.tables.top_products;
  const maxP = Math.max(...prods.map((p) => p.Revenue), 1) * 1.08;
  const slotH = prods.length > 0 ? c2H / Math.max(prods.length, 1) : 0.25;
  const barH = Math.min(slotH * 0.65, 0.22);

  doc.setDrawColor(...gridLine);
  doc.setLineWidth(0.008);
  for (let tick = 0; tick <= 4; tick++) {
    const frac = tick / 4;
    const x = c2X + frac * c2W;
    doc.line(x, c2Y, x, c2Y + c2H);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...muted);
    doc.text(Math.round(frac * maxP).toLocaleString('en-US'), x, c2Y + c2H + 0.16, { align: 'center' });
  }

  prods.forEach((p, idx) => {
    const centerY = c2Y + idx * slotH + slotH / 2;
    const bw = (p.Revenue / maxP) * c2W;
    doc.setFillColor(...navy);
    doc.rect(c2X, centerY - barH / 2, bw, barH, 'F');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...bodyDark);
    const shortLabel = p.Description.length > 30 ? p.Description.slice(0, 30) : p.Description;
    doc.text(shortLabel, c2X - 0.08, centerY + 0.03, { align: 'right' });
  });

  doc.setDrawColor(...bodyDark);
  doc.setLineWidth(0.01);
  doc.line(c2X, c2Y, c2X, c2Y + c2H);
  doc.line(c2X, c2Y + c2H, c2X + c2W, c2Y + c2H);

  // Insights section
  let curY = 8.92;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...bodyDark);
  doc.text('Insights', marginX, curY);
  curY += 0.25;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...bodyDark);
  for (const text of result.insights) {
    doc.text(`- ${text}`, marginX, curY);
    curY += 0.24;
  }

  // Data quality footer
  const removed = result.summary.rows_before - result.summary.rows_after;
  const dqY = 10.18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...bodyDark);
  doc.text('Data quality', marginX, dqY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...bodyDark);
  doc.text(
    `Rows before cleaning: ${result.summary.rows_before.toLocaleString('en-US')}  |  Rows after cleaning: ${result.summary.rows_after.toLocaleString('en-US')}  |  Removed or moved: ${removed.toLocaleString('en-US')}`,
    marginX,
    dqY + 0.24
  );

  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text(
    'Rules: duplicates removed, cancellations separated, invalid quantity or price removed,',
    marginX,
    dqY + 0.48
  );
  doc.text(
    'missing IDs and outliers flagged. Full log is in the workbook (Issues Log sheet).',
    marginX,
    dqY + 0.64
  );

  doc.save('snapshot.pdf');
}

export async function downloadPythonRepoZip(
  files: RepoFileEntry[],
  customReadme?: string
): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('retail-data-quality-snapshot');
  if (!root) return;

  for (const file of files) {
    const content = file.path === 'README.md' && customReadme ? customReadme : file.content;
    root.file(file.path, content);
  }
  root.file('data/.gitkeep', '');
  root.file('outputs/.gitkeep', '');

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, 'retail-data-quality-snapshot.zip');
}

export function downloadTextFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  triggerDownload(blob, filename);
}

/**
 * Exports the exact 7-row unit test fixture from tests/test_pipeline.py
 * as an .xlsx or .csv file so users can test the upload workflow end-to-end.
 */
export function downloadSampleFixtureXlsx(rows: Record<string, unknown>[]): void {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows, {
    header: [
      'InvoiceNo',
      'StockCode',
      'Description',
      'Quantity',
      'InvoiceDate',
      'UnitPrice',
      'CustomerID',
      'Country',
    ],
  });
  ws['!cols'] = [
    { wch: 12 },
    { wch: 11 },
    { wch: 16 },
    { wch: 10 },
    { wch: 20 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Online Retail');
  XLSX.writeFile(wb, 'online_retail_test_fixture.xlsx');
}

export function downloadSampleFixtureCsv(rows: Record<string, unknown>[]): void {
  downloadCsv(rows, 'online_retail_test_fixture.csv');
}

