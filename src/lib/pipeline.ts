import * as XLSX from 'xlsx';
import type {
  CleanRow,
  CleaningLogRow,
  CustomerRow,
  MonthlyRow,
  PipelineKpis,
  PipelineResult,
  PipelineSummary,
  PipelineTables,
  ProductRow,
  QualityCheckRow,
  RawRow,
  ReconciliationRow,
  UnitTestOutcome,
} from './types';

export const REQUIRED_COLUMNS = [
  'InvoiceNo',
  'StockCode',
  'Description',
  'Quantity',
  'InvoiceDate',
  'UnitPrice',
  'CustomerID',
  'Country',
] as const;

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function formatDateYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateIsoLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}:${ss}`;
}

function formatYearMonth(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function parseDateValue(val: unknown): Date {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val;
  }
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      return new Date(parsed.y, parsed.m - 1, parsed.d, parsed.H, parsed.M, Math.floor(parsed.S));
    }
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    // Handle common ISO/CSV formats cleanly
    const normalized = trimmed.replace(' ', 'T');
    const dt = new Date(normalized);
    if (!Number.isNaN(dt.getTime())) {
      return dt;
    }
    const fallback = new Date(trimmed);
    if (!Number.isNaN(fallback.getTime())) {
      return fallback;
    }
  }
  return new Date(NaN);
}

function normalizeNullString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val);
  if (s === '' || s.toLowerCase() === 'nan' || s.toLowerCase() === 'none') {
    return null;
  }
  return s;
}

function normalizeCustomerId(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

/**
 * Matches pandas Series.quantile(q) using linear interpolation (method='linear').
 */
export function quantileLinear(values: number[], q: number): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const lower = Math.floor(pos);
  const upper = Math.ceil(pos);
  if (lower === upper) return sorted[lower];
  const weight = pos - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

/**
 * Upper limit for normal order quantity: Q3 + 3 x IQR, using positive quantities.
 * Mirrors src/quality.py: outlier_threshold().
 */
export function outlierThreshold(quantities: number[]): number {
  const positive = quantities.filter((q) => q > 0);
  if (positive.length === 0) return Number.NaN;
  const q1 = quantileLinear(positive, 0.25);
  const q3 = quantileLinear(positive, 0.75);
  return q3 + 3 * (q3 - q1);
}

function rowSignature(r: RawRow): string {
  const desc = r.Description === null ? '\0NULL\0' : r.Description;
  const cid = r.CustomerID === null ? '\0NULL\0' : String(r.CustomerID);
  return [
    r.InvoiceNo,
    r.StockCode,
    desc,
    String(r.Quantity),
    r.InvoiceDateIso,
    String(r.UnitPrice),
    cid,
    r.Country,
  ].join('\x1f');
}

/**
 * Parses an uploaded .xlsx, .xls, or .csv file (ISO-8859-1 for CSV to match pandas).
 */
export async function parseUploadedFile(file: File): Promise<{ rows: RawRow[]; countries: string[] }> {
  const buffer = await file.arrayBuffer();
  const lower = file.name.toLowerCase();
  let workbook: XLSX.WorkBook;

  if (lower.endsWith('.csv')) {
    const decoder = new TextDecoder('iso-8859-1');
    const text = decoder.decode(buffer);
    workbook = XLSX.read(text, { type: 'string', cellDates: true });
  } else {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  }

  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    throw new Error('The uploaded file contains no worksheets.');
  }
  const sheet = workbook.Sheets[firstSheet];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: true,
  });

  if (jsonRows.length === 0) {
    throw new Error('The uploaded file contains no data rows.');
  }

  const presentCols = new Set(Object.keys(jsonRows[0]));
  const missing = REQUIRED_COLUMNS.filter((c) => !presentCols.has(c));
  if (missing.length > 0) {
    throw new Error(`Missing columns: ${missing.join(', ')}`);
  }

  const countrySet = new Set<string>();
  const rows: RawRow[] = [];

  for (const r of jsonRows) {
    const invoiceDate = parseDateValue(r.InvoiceDate);
    if (Number.isNaN(invoiceDate.getTime())) {
      continue;
    }
    const country = r.Country === null || r.Country === undefined ? '' : String(r.Country);
    if (country) countrySet.add(country);

    rows.push({
      InvoiceNo: r.InvoiceNo === null || r.InvoiceNo === undefined ? '' : String(r.InvoiceNo),
      StockCode: r.StockCode === null || r.StockCode === undefined ? '' : String(r.StockCode),
      Description: normalizeNullString(r.Description),
      Quantity: Number(r.Quantity),
      InvoiceDate: invoiceDate,
      InvoiceDateIso: formatDateIsoLocal(invoiceDate),
      UnitPrice: Number(r.UnitPrice),
      CustomerID: normalizeCustomerId(r.CustomerID),
      Country: country,
    });
  }

  if (rows.length === 0) {
    throw new Error('No valid rows with parseable InvoiceDate values were found.');
  }

  const countries = Array.from(countrySet).sort((a, b) => a.localeCompare(b));
  return { rows, countries };
}

/**
 * Exact 8 data quality checks on raw data. Mirrors src/quality.py: run_checks().
 */
export function runChecks(df: RawRow[]): { checks: QualityCheckRow[]; outlierLimit: number } {
  const total = df.length;
  const limit = outlierThreshold(df.map((r) => r.Quantity));
  const seen = new Set<string>();
  let dupCount = 0;
  let missingCid = 0;
  let missingDesc = 0;
  let cancelled = 0;
  let qtyZeroNeg = 0;
  let priceZeroNeg = 0;
  let outlierCount = 0;

  for (const r of df) {
    const sig = rowSignature(r);
    if (seen.has(sig)) {
      dupCount += 1;
    } else {
      seen.add(sig);
    }
    if (r.CustomerID === null) missingCid += 1;
    if (r.Description === null) missingDesc += 1;
    if (r.InvoiceNo.startsWith('C')) cancelled += 1;
    if (r.Quantity <= 0) qtyZeroNeg += 1;
    if (r.UnitPrice <= 0) priceZeroNeg += 1;
    const saleLike = r.Quantity > 0 && r.UnitPrice > 0;
    if (saleLike && Number.isFinite(limit) && r.Quantity > limit) outlierCount += 1;
  }

  const limitLabel = Number.isFinite(limit) ? limit.toFixed(0) : 'N/A';
  const rawChecks: Array<[string, number, string]> = [
    ['Total rows', total, 'Starting size of the data'],
    ['Exact duplicate rows', dupCount, 'Double counts sales'],
    ['Missing CustomerID', missingCid, 'Cannot be used for customer-level analysis'],
    ['Missing Description', missingDesc, 'Products cannot be named in reports'],
    ['Cancelled invoices (start with C)', cancelled, 'These are returns, not sales'],
    ['Quantity zero or negative', qtyZeroNeg, 'Not a valid sale (overlaps with cancellations)'],
    ['UnitPrice zero or negative', priceZeroNeg, 'Not a valid sale'],
    [`Quantity outliers (above ${limitLabel})`, outlierCount, 'Could be bulk orders or entry errors'],
  ];

  const checks: QualityCheckRow[] = rawChecks.map(([Check, Rows, why]) => ({
    Check,
    Rows,
    'Percent of rows': total > 0 ? roundTo((Rows / total) * 100, 2) : 0,
    'Why it matters': why,
  }));

  return { checks, outlierLimit: limit };
}

/**
 * Exact 7 ordered cleaning rules. Mirrors src/clean.py: clean().
 */
export function cleanData(df: RawRow[]): {
  work: CleanRow[];
  cancellations: RawRow[];
  log: CleaningLogRow[];
  summary: PipelineSummary;
  outlierLimitClean: number;
} {
  const log: CleaningLogRow[] = [];
  const record = (Issue: string, rows: number, Action: string, Reason: string) => {
    log.push({ Issue, 'Rows affected': rows, Action, Reason });
  };

  const rows_before = df.length;

  // 1. Exact duplicates
  const seen = new Set<string>();
  const deduped: RawRow[] = [];
  for (const r of df) {
    const sig = rowSignature(r);
    if (!seen.has(sig)) {
      seen.add(sig);
      deduped.push({ ...r });
    }
  }
  record(
    'Exact duplicate rows',
    df.length - deduped.length,
    'Removed',
    'Duplicates double count sales'
  );

  // 2. Cancelled invoices go to their own table
  const cancellations: RawRow[] = [];
  const nonCancelled: RawRow[] = [];
  for (const r of deduped) {
    if (r.InvoiceNo.startsWith('C')) {
      cancellations.push(r);
    } else {
      nonCancelled.push(r);
    }
  }
  record(
    'Cancelled invoices',
    cancellations.length,
    'Moved to Cancellations sheet',
    'Returns are not sales'
  );

  // 3. Zero or negative quantity (not already handled as cancellations)
  const positiveQty = nonCancelled.filter((r) => r.Quantity > 0);
  record(
    'Quantity zero or negative (not cancellations)',
    nonCancelled.length - positiveQty.length,
    'Removed',
    'Not a valid sale'
  );

  // 4. Zero or negative price
  const positivePrice = positiveQty.filter((r) => r.UnitPrice > 0);
  record(
    'UnitPrice zero or negative',
    positiveQty.length - positivePrice.length,
    'Removed',
    'Not a valid sale'
  );

  // 5. Missing description
  let missingDescCount = 0;
  const withDesc = positivePrice.map((r) => {
    if (r.Description === null) {
      missingDescCount += 1;
      return { ...r, Description: 'UNKNOWN' };
    }
    return { ...r, Description: r.Description };
  });
  record(
    'Missing Description',
    missingDescCount,
    "Filled with 'UNKNOWN'",
    'Row is still a valid sale'
  );

  // 6. Missing customer ID: keep, but flag
  let missingCidCount = 0;
  const withCidFlag = withDesc.map((r) => {
    const HasCustomerID = r.CustomerID !== null;
    if (!HasCustomerID) missingCidCount += 1;
    return { ...r, HasCustomerID };
  });
  record(
    'Missing CustomerID',
    missingCidCount,
    'Kept and flagged',
    'Valid sale, but excluded from customer-level results'
  );

  // 7. Revenue and quantity outliers: keep, but flag
  const limit = outlierThreshold(withCidFlag.map((r) => r.Quantity));
  let outlierCount = 0;
  const work: CleanRow[] = withCidFlag.map((r) => {
    const Revenue = roundTo(r.Quantity * r.UnitPrice, 2);
    const QuantityOutlier = Number.isFinite(limit) && r.Quantity > limit;
    if (QuantityOutlier) outlierCount += 1;
    return {
      ...r,
      Revenue,
      QuantityOutlier,
    };
  });
  const limitLabel = Number.isFinite(limit) ? limit.toFixed(0) : 'N/A';
  record(
    `Quantity outliers (above ${limitLabel})`,
    outlierCount,
    'Kept and flagged',
    'May be genuine bulk orders; review before removing'
  );

  return {
    work,
    cancellations,
    log,
    summary: { rows_before, rows_after: work.length },
    outlierLimitClean: limit,
  };
}

/**
 * Mirrors src/analysis.py: build_tables().
 */
export function buildTables(work: CleanRow[]): {
  tables: PipelineTables;
  kpis: PipelineKpis;
  insights: string[];
} {
  const monthMap = new Map<string, number>();
  const productMap = new Map<string, number>();
  const customerMap = new Map<number, number>();
  const invoiceSet = new Set<string>();

  let totalRaw = 0;
  let noIdRev = 0;
  let minTime = Infinity;
  let maxTime = -Infinity;
  let minDate = new Date();
  let maxDate = new Date();

  for (const r of work) {
    const ym = formatYearMonth(r.InvoiceDate);
    monthMap.set(ym, (monthMap.get(ym) ?? 0) + r.Revenue);
    productMap.set(r.Description, (productMap.get(r.Description) ?? 0) + r.Revenue);
    if (r.CustomerID !== null) {
      const cidInt = Math.trunc(r.CustomerID);
      customerMap.set(cidInt, (customerMap.get(cidInt) ?? 0) + r.Revenue);
    } else {
      noIdRev += r.Revenue;
    }
    invoiceSet.add(r.InvoiceNo);
    totalRaw += r.Revenue;

    const t = r.InvoiceDate.getTime();
    if (t < minTime) {
      minTime = t;
      minDate = r.InvoiceDate;
    }
    if (t > maxTime) {
      maxTime = t;
      maxDate = r.InvoiceDate;
    }
  }

  const monthly: MonthlyRow[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([Month, rev]) => ({ Month, Revenue: roundTo(rev, 2) }));

  const products_all: ProductRow[] = Array.from(productMap.entries())
    .map(([Description, rev]) => ({ Description, Revenue: roundTo(rev, 2) }))
    .sort((a, b) => b.Revenue - a.Revenue || a.Description.localeCompare(b.Description));

  const customers_all: CustomerRow[] = Array.from(customerMap.entries())
    .map(([CustomerID, rev]) => ({ CustomerID, Revenue: roundTo(rev, 2) }))
    .sort((a, b) => b.Revenue - a.Revenue || a.CustomerID - b.CustomerID);

  const tables: PipelineTables = {
    monthly,
    products_all,
    customers_all,
    top_products: products_all.slice(0, 10),
    top_customers: customers_all.slice(0, 10),
  };

  const total = roundTo(totalRaw, 2);
  const orders = invoiceSet.size;
  const kpis: PipelineKpis = {
    total_revenue: total,
    orders,
    avg_order_value: orders > 0 ? roundTo(total / orders, 2) : 0,
    date_from: work.length > 0 ? formatDateYmd(minDate) : '-',
    date_to: work.length > 0 ? formatDateYmd(maxDate) : '-',
    revenue_without_customer_id: roundTo(noIdRev, 2),
  };

  const insights: string[] = [];
  if (monthly.length > 0 && total > 0) {
    const peak = monthly.reduce((best, cur) => (cur.Revenue > best.Revenue ? cur : best), monthly[0]);
    const top10Sum = tables.top_products.reduce((s, p) => s + p.Revenue, 0);
    const top10Share = (top10Sum / total) * 100;
    const noIdShare = (kpis.revenue_without_customer_id / total) * 100;

    insights.push(
      `Revenue peaks in ${peak.Month} at ${Math.round(peak.Revenue).toLocaleString('en-US')}.`
    );
    insights.push(`The top 10 products make up ${top10Share.toFixed(1)}% of revenue.`);
    insights.push(
      `${noIdShare.toFixed(1)}% of revenue has no CustomerID, so customer-level results leave it out.`
    );
  }

  return { tables, kpis, insights };
}

/**
 * Mirrors src/analysis.py: reconcile(). Raises Error if any table deviates > 0.05.
 */
export function reconcile(
  work: CleanRow[],
  tables: PipelineTables,
  kpis: PipelineKpis
): ReconciliationRow[] {
  const total = work.reduce((s, r) => s + r.Revenue, 0);
  const monthlySum = tables.monthly.reduce((s, r) => s + r.Revenue, 0);
  const productSum = tables.products_all.reduce((s, r) => s + r.Revenue, 0);
  const customerSum = tables.customers_all.reduce((s, r) => s + r.Revenue, 0);

  const checks: Array<[string, number, number]> = [
    ['Monthly table total', total, monthlySum],
    ['Product table total', total, productSum],
    ['Customer table + no-ID revenue', total, customerSum + kpis.revenue_without_customer_id],
  ];

  const rows: ReconciliationRow[] = checks.map(([Check, expected, actual]) => {
    const ok = Math.abs(expected - actual) <= 0.05;
    return {
      Check,
      Expected: roundTo(expected, 2),
      Actual: roundTo(actual, 2),
      Match: ok ? 'YES' : 'NO',
    };
  });

  if (rows.some((r) => r.Match === 'NO')) {
    const detail = rows.map((r) => `${r.Check}: expected ${r.Expected}, got ${r.Actual} (${r.Match})`).join('; ');
    throw new Error(`Reconciliation failed: ${detail}`);
  }
  return rows;
}

/**
 * Exact 7-row fixture from tests/test_pipeline.py (Section 5, page 13).
 * NOT fabricated retail data — used solely to verify pipeline rules and unit tests.
 */
export function getUnitTestFixtureRows(): RawRow[] {
  const tuples: Array<[string, string, string | null, number, string, number, number | null, string]> = [
    ['1001', 'A', 'MUG', 2, '2011-01-05', 3.0, 1.0, 'France'],
    ['1001', 'A', 'MUG', 2, '2011-01-05', 3.0, 1.0, 'France'],
    ['1002', 'B', 'LAMP', 1, '2011-02-10', 10.0, null, 'France'],
    ['C1003', 'A', 'MUG', -1, '2011-02-11', 3.0, 1.0, 'France'],
    ['1004', 'C', null, 5, '2011-03-01', 0.0, 2.0, 'France'],
    ['1005', 'D', 'BOWL', 0, '2011-03-02', 4.0, 2.0, 'France'],
    ['1006', 'E', 'PLATE', 4, '2011-03-03', 2.5, 3.0, 'France'],
  ];

  return tuples.map(([InvoiceNo, StockCode, Description, Quantity, dateStr, UnitPrice, CustomerID, Country]) => {
    const d = new Date(`${dateStr}T00:00:00`);
    return {
      InvoiceNo,
      StockCode,
      Description,
      Quantity,
      InvoiceDate: d,
      InvoiceDateIso: formatDateIsoLocal(d),
      UnitPrice,
      CustomerID,
      Country,
    };
  });
}

export function runPipeline(
  allRows: RawRow[],
  country: string,
  sourceLabel: string,
  sourceKind: 'upload' | 'unit-test-fixture',
  availableCountries: string[]
): PipelineResult {
  const raw = country ? allRows.filter((r) => r.Country === country) : allRows;
  if (raw.length === 0) {
    throw new Error(`No rows found for country: ${country}`);
  }

  const { checks, outlierLimit: outlierLimitRaw } = runChecks(raw);
  const { work, cancellations, log, summary, outlierLimitClean } = cleanData(raw);
  const { tables, kpis, insights } = buildTables(work);

  let recon: ReconciliationRow[] = [];
  let reconPassed = true;
  let reconError: string | null = null;
  try {
    recon = reconcile(work, tables, kpis);
  } catch (err) {
    reconPassed = false;
    reconError = err instanceof Error ? err.message : 'Reconciliation failed.';
    // Compute rows without throwing so UI can display exact mismatch
    const total = work.reduce((s, r) => s + r.Revenue, 0);
    const m = tables.monthly.reduce((s, r) => s + r.Revenue, 0);
    const p = tables.products_all.reduce((s, r) => s + r.Revenue, 0);
    const c = tables.customers_all.reduce((s, r) => s + r.Revenue, 0) + kpis.revenue_without_customer_id;
    recon = [
      { Check: 'Monthly table total', Expected: roundTo(total, 2), Actual: roundTo(m, 2), Match: Math.abs(total - m) <= 0.05 ? 'YES' : 'NO' },
      { Check: 'Product table total', Expected: roundTo(total, 2), Actual: roundTo(p, 2), Match: Math.abs(total - p) <= 0.05 ? 'YES' : 'NO' },
      { Check: 'Customer table + no-ID revenue', Expected: roundTo(total, 2), Actual: roundTo(c, 2), Match: Math.abs(total - c) <= 0.05 ? 'YES' : 'NO' },
    ];
  }

  return {
    sourceLabel,
    sourceKind,
    country,
    availableCountries,
    raw,
    work,
    cancellations,
    checks,
    log,
    recon,
    reconPassed,
    reconError,
    tables,
    kpis,
    insights,
    summary,
    outlierLimitRaw,
    outlierLimitClean,
  };
}

/**
 * Executes all 4 unit tests from tests/test_pipeline.py in-browser.
 */
export function runUnitTests(): UnitTestOutcome[] {
  const sample = getUnitTestFixtureRows();
  const outcomes: UnitTestOutcome[] = [];

  // 1. test_checks_count_each_problem
  try {
    const { checks } = runChecks(sample);
    const byName = new Map(checks.map((c) => [c.Check, c.Rows]));
    if (byName.get('Total rows') !== 7) throw new Error('Expected Total rows == 7');
    if (byName.get('Exact duplicate rows') !== 1) throw new Error('Expected Exact duplicate rows == 1');
    if (byName.get('Missing CustomerID') !== 1) throw new Error('Expected Missing CustomerID == 1');
    if (byName.get('Cancelled invoices (start with C)') !== 1) throw new Error('Expected Cancelled invoices == 1');
    outcomes.push({
      name: 'test_checks_count_each_problem',
      description: 'Counts total rows (7), duplicates (1), missing CustomerID (1), and cancellations (1).',
      passed: true,
      detail: 'All 4 assertions passed on the 7-row fixture.',
    });
  } catch (err) {
    outcomes.push({
      name: 'test_checks_count_each_problem',
      description: 'Counts total rows (7), duplicates (1), missing CustomerID (1), and cancellations (1).',
      passed: false,
      detail: err instanceof Error ? err.message : 'Failed',
    });
  }

  // 2. test_clean_applies_rules_in_order
  try {
    const { work, cancellations, log, summary } = cleanData(sample);
    const byIssue = new Map(log.map((l) => [l.Issue, l['Rows affected']]));
    if (byIssue.get('Exact duplicate rows') !== 1) throw new Error('Expected Exact duplicate rows == 1');
    if (byIssue.get('Cancelled invoices') !== 1) throw new Error('Expected Cancelled invoices == 1');
    if (byIssue.get('Missing CustomerID') !== 1) throw new Error('Expected Missing CustomerID == 1');
    if (byIssue.get('UnitPrice zero or negative') !== 1) throw new Error('Expected UnitPrice zero or negative == 1');
    if (summary.rows_before !== 7) throw new Error('Expected rows_before == 7');
    if (summary.rows_after !== 3) throw new Error('Expected rows_after == 3');
    if (cancellations.length !== 1) throw new Error('Expected len(cancellations) == 1');
    if (!work.every((r) => r.Revenue > 0)) throw new Error('Expected all Revenue > 0');
    outcomes.push({
      name: 'test_clean_applies_rules_in_order',
      description: 'Applies all 7 rules in order, reducing 7 rows to 3 valid sales and 1 cancellation.',
      passed: true,
      detail: 'All 8 assertions passed (rows 7 -> 3, cancellations = 1, all Revenue > 0).',
    });
  } catch (err) {
    outcomes.push({
      name: 'test_clean_applies_rules_in_order',
      description: 'Applies all 7 rules in order, reducing 7 rows to 3 valid sales and 1 cancellation.',
      passed: false,
      detail: err instanceof Error ? err.message : 'Failed',
    });
  }

  // 3. test_reconciliation_passes_on_clean_data
  try {
    const { work } = cleanData(sample);
    const { tables, kpis } = buildTables(work);
    const recon = reconcile(work, tables, kpis);
    if (!recon.every((r) => r.Match === 'YES')) throw new Error('Expected all Match == YES');
    outcomes.push({
      name: 'test_reconciliation_passes_on_clean_data',
      description: 'Monthly, product, and customer + no-ID revenue match clean total within 0.05.',
      passed: true,
      detail: `All 3 tables matched clean total (${kpis.total_revenue.toFixed(2)}).`,
    });
  } catch (err) {
    outcomes.push({
      name: 'test_reconciliation_passes_on_clean_data',
      description: 'Monthly, product, and customer + no-ID revenue match clean total within 0.05.',
      passed: false,
      detail: err instanceof Error ? err.message : 'Failed',
    });
  }

  // 4. test_reconciliation_fails_when_a_total_is_wrong
  try {
    const { work } = cleanData(sample);
    const { tables, kpis } = buildTables(work);
    const tamperedTables: PipelineTables = {
      ...tables,
      monthly: tables.monthly.map((m, idx) => (idx === 0 ? { ...m, Revenue: m.Revenue + 100 } : m)),
    };
    let threw = false;
    try {
      reconcile(work, tamperedTables, kpis);
    } catch {
      threw = true;
    }
    if (!threw) throw new Error('Expected reconciliation to throw when monthly total is tampered by +100');
    outcomes.push({
      name: 'test_reconciliation_fails_when_a_total_is_wrong',
      description: 'Raises an error when monthly revenue is altered by +100.',
      passed: true,
      detail: 'AssertionError raised as expected on tampered total.',
    });
  } catch (err) {
    outcomes.push({
      name: 'test_reconciliation_fails_when_a_total_is_wrong',
      description: 'Raises an error when monthly revenue is altered by +100.',
      passed: false,
      detail: err instanceof Error ? err.message : 'Failed',
    });
  }

  return outcomes;
}
