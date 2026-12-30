export interface RawRow {
  InvoiceNo: string;
  StockCode: string;
  Description: string | null;
  Quantity: number;
  InvoiceDate: Date;
  InvoiceDateIso: string;
  UnitPrice: number;
  CustomerID: number | null;
  Country: string;
}

export interface CleanRow extends RawRow {
  Description: string;
  HasCustomerID: boolean;
  Revenue: number;
  QuantityOutlier: boolean;
}

export interface QualityCheckRow {
  Check: string;
  Rows: number;
  'Percent of rows': number;
  'Why it matters': string;
}

export interface CleaningLogRow {
  Issue: string;
  'Rows affected': number;
  Action: string;
  Reason: string;
}

export interface ReconciliationRow {
  Check: string;
  Expected: number;
  Actual: number;
  Match: 'YES' | 'NO';
}

export interface MonthlyRow {
  Month: string;
  Revenue: number;
}

export interface ProductRow {
  Description: string;
  Revenue: number;
}

export interface CustomerRow {
  CustomerID: number;
  Revenue: number;
}

export interface PipelineKpis {
  total_revenue: number;
  orders: number;
  avg_order_value: number;
  date_from: string;
  date_to: string;
  revenue_without_customer_id: number;
}

export interface PipelineTables {
  monthly: MonthlyRow[];
  products_all: ProductRow[];
  customers_all: CustomerRow[];
  top_products: ProductRow[];
  top_customers: CustomerRow[];
}

export interface PipelineSummary {
  rows_before: number;
  rows_after: number;
}

export interface PipelineResult {
  sourceLabel: string;
  sourceKind: 'upload' | 'unit-test-fixture';
  country: string;
  availableCountries: string[];
  raw: RawRow[];
  work: CleanRow[];
  cancellations: RawRow[];
  checks: QualityCheckRow[];
  log: CleaningLogRow[];
  recon: ReconciliationRow[];
  reconPassed: boolean;
  reconError: string | null;
  tables: PipelineTables;
  kpis: PipelineKpis;
  insights: string[];
  summary: PipelineSummary;
  outlierLimitRaw: number;
  outlierLimitClean: number;
}

export interface UnitTestOutcome {
  name: string;
  description: string;
  passed: boolean;
  detail: string;
}

export interface RepoFileEntry {
  path: string;
  folder: string;
  name: string;
  language: 'python' | 'yaml' | 'ini' | 'text' | 'markdown';
  description: string;
  content: string;
}
