import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  downloadCsv,
  downloadExcelWorkbook,
  downloadSampleFixtureCsv,
  downloadSampleFixtureXlsx,
  downloadSnapshotPdf,
} from '../lib/exports';
import { getUnitTestFixtureRows } from '../lib/pipeline';
import type { PipelineResult } from '../lib/types';

interface SnapshotViewProps {
  result: PipelineResult | null;
  loading: boolean;
  error: string | null;
  onFileSelected: (file: File) => void;
  onLoadFixture: () => void;
  onCountryChange: (country: string) => void;
  onNavigate: (tab: 'issues' | 'explorer' | 'repo' | 'guide') => void;
}

export const SnapshotView: React.FC<SnapshotViewProps> = ({
  result,
  loading,
  error,
  onFileSelected,
  onLoadFixture,
  onCountryChange,
  onNavigate,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelected(file);
    e.target.value = '';
  };

  const getFixtureSheetRows = () =>
    getUnitTestFixtureRows().map((r) => ({
      InvoiceNo: r.InvoiceNo,
      StockCode: r.StockCode,
      Description: r.Description ?? '',
      Quantity: r.Quantity,
      InvoiceDate: r.InvoiceDateIso,
      UnitPrice: r.UnitPrice,
      CustomerID: r.CustomerID ?? '',
      Country: r.Country,
    }));

  if (!result) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] text-balance">
            Retail Data Quality Snapshot
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#475569]">
            Upload the UCI Online Retail dataset (<span className="font-mono text-[13px]">.xlsx</span> or{' '}
            <span className="font-mono text-[13px]">.csv</span>) to run all 8 data quality checks, 7 ordered cleaning
            rules, and reconciliation checks directly in your browser. No sample numbers are fabricated.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">Unable to process file</p>
              <p className="mt-0.5 text-[#7F1D1D]">{error}</p>
            </div>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed bg-white px-6 py-12 text-center transition-colors ${
            dragging ? 'border-[#12365A] bg-[#EEF3F8]' : 'border-[#CBD5E1]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="sr-only"
            onChange={handleInputChange}
          />
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#EEF3F8] text-[#12365A]">
            <Upload className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">
            {loading ? 'Reading dataset and running pipeline...' : 'Drop Online Retail.xlsx or CSV here'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-[#64748B]">
            Expected columns: InvoiceNo, StockCode, Description, Quantity, InvoiceDate, UnitPrice, CustomerID, Country.
            Processing stays strictly local in your browser.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#12365A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0E2B48] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4" />
              Choose Dataset File
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onLoadFixture}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <FlaskConical className="h-4 w-4 text-[#475569]" />
              Load 7-Row Unit Test Fixture
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[#475569]">
            <span className="text-[#64748B]">Download 7-row test fixture to try uploading:</span>
            <button
              type="button"
              onClick={() => downloadSampleFixtureXlsx(getFixtureSheetRows())}
              className="inline-flex items-center gap-1 font-medium text-[#12365A] underline hover:no-underline whitespace-nowrap"
            >
              <Download className="h-3 w-3" />
              test_fixture.xlsx
            </button>
            <button
              type="button"
              onClick={() => downloadSampleFixtureCsv(getFixtureSheetRows())}
              className="inline-flex items-center gap-1 font-medium text-[#12365A] underline hover:no-underline whitespace-nowrap"
            >
              <Download className="h-3 w-3" />
              test_fixture.csv
            </button>
          </div>
          <p className="mt-3 text-xs text-[#64748B]">
            Real dataset source:{' '}
            <a
              href="https://archive.ics.uci.edu/dataset/352/online+retail"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-[#12365A]"
            >
              UCI Machine Learning Repository — Online Retail (Dataset 352)
            </a>
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#64748B]">01. Quality checks</p>
            <p className="text-sm font-semibold text-[#0F172A]">8 automated checks</p>
            <p className="text-xs leading-relaxed text-[#475569]">
              Duplicates, missing IDs, missing descriptions, cancellations, invalid quantities/prices, IQR outliers.
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#64748B]">02. Fixed rule order</p>
            <p className="text-sm font-semibold text-[#0F172A]">7 documented cleaning rules</p>
            <p className="text-xs leading-relaxed text-[#475569]">
              Separates returns, removes invalid sales, preserves guest orders, flags bulk outliers.
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#64748B]">03. Accuracy gate</p>
            <p className="text-sm font-semibold text-[#0F172A]">3 reconciliation checks</p>
            <p className="text-xs leading-relaxed text-[#475569]">
              Proves monthly, product, and customer + no-ID totals match clean sales within 0.05.
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#64748B]">04. Deliverables</p>
            <p className="text-sm font-semibold text-[#0F172A]">Python repo, Excel & PDF</p>
            <button
              type="button"
              onClick={() => onNavigate('repo')}
              className="inline-flex items-center gap-1 pt-0.5 text-xs font-medium text-[#12365A] hover:underline whitespace-nowrap shrink-0"
            >
              Inspect Python project
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const removedCount = result.summary.rows_before - result.summary.rows_after;

  return (
    <div className="space-y-6">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="sr-only"
        onChange={handleInputChange}
      />

      {/* Context Header */}
      <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
            <span>{result.sourceKind === 'unit-test-fixture' ? 'Unit test fixture (tests/test_pipeline.py)' : result.sourceLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {result.kpis.date_from} to {result.kpis.date_to}
            </span>
            <span aria-hidden="true">·</span>
            <span>Public practice data</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0F172A]">
            Retail Sales Snapshot: {result.country}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {result.availableCountries.length > 1 && (
            <label className="flex items-center gap-2 text-xs text-[#475569]">
              <span className="whitespace-nowrap">Country</span>
              <select
                value={result.country}
                onChange={(e) => onCountryChange(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-sm font-medium text-[#0F172A] focus:border-[#12365A] focus:outline-none"
              >
                {result.availableCountries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            Replace File
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Reconciliation Gate Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
          result.reconPassed
            ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
            : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
        }`}
      >
        <div className="flex items-center gap-2">
          {result.reconPassed ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
          )}
          <span className="font-medium">
            {result.reconPassed
              ? 'Reconciliation passed: Monthly, Product, and Customer + no-ID totals match Clean Revenue within 0.05.'
              : result.reconError ?? 'Reconciliation failed.'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('issues')}
          className="text-xs font-medium underline hover:no-underline whitespace-nowrap shrink-0"
        >
          View Issues Log
        </button>
      </div>

      {/* Headline KPIs & Cleaning Funnel */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Total revenue</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#12365A] tabular-nums">
            {result.kpis.total_revenue.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Clean sales rows only</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Orders</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#12365A] tabular-nums">
            {result.kpis.orders.toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Unique InvoiceNo values</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Average order value</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#12365A] tabular-nums">
            {result.kpis.avg_order_value.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Total revenue / orders</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Data quality summary</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {result.summary.rows_after.toLocaleString('en-US')}{' '}
            <span className="text-sm font-normal text-[#64748B]">
              / {result.summary.rows_before.toLocaleString('en-US')}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {removedCount.toLocaleString('en-US')} rows removed or moved
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-[#0F172A]">Revenue by month</h2>
            <span className="text-xs text-[#64748B] tabular-nums">
              {result.tables.monthly.length} {result.tables.monthly.length === 1 ? 'month' : 'months'}
            </span>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result.tables.monthly} margin={{ top: 8, right: 16, left: 4, bottom: 20 }}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="Month"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  angle={result.tables.monthly.length > 6 ? -35 : 0}
                  textAnchor={result.tables.monthly.length > 6 ? 'end' : 'middle'}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  tick={{ fill: '#475569', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => Number(v).toLocaleString('en-US')}
                />
                <Tooltip
                  formatter={(value) => [
                    Number(value).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                    'Revenue',
                  ]}
                  contentStyle={{
                    borderColor: '#CBD5E1',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="Revenue"
                  stroke="#12365A"
                  strokeWidth={2.25}
                  dot={{ r: 3.5, fill: '#12365A' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-[#0F172A]">Top 10 products by revenue</h2>
            <span className="text-xs text-[#64748B] tabular-nums">
              {result.tables.top_products.length} products
            </span>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={result.tables.top_products}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
              >
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickFormatter={(v) => Number(v).toLocaleString('en-US')}
                />
                <YAxis
                  type="category"
                  dataKey="Description"
                  width={150}
                  tick={{ fill: '#334155', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: string) => (v.length > 22 ? `${v.slice(0, 22)}…` : v)}
                />
                <Tooltip
                  formatter={(value) => [
                    Number(value).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                    'Revenue',
                  ]}
                  contentStyle={{
                    borderColor: '#CBD5E1',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Revenue" fill="#12365A" radius={[0, 4, 4, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Plain-English Insights + Export Controls */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-[#0F172A]">Plain-English insights</h2>
          <ul className="mt-3 divide-y divide-[#F1F5F9]">
            {result.insights.map((line, i) => (
              <li key={i} className="flex items-start gap-3 py-2.5 text-sm leading-relaxed text-[#334155]">
                <span className="font-mono text-xs font-medium text-[#64748B] pt-0.5">0{i + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[#64748B]">
            Rules applied: duplicates removed, cancellations separated, invalid quantity or price removed, missing
            descriptions filled with &apos;UNKNOWN&apos;, missing CustomerIDs and quantity outliers flagged.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h2 className="text-base font-semibold text-[#0F172A]">Download outputs</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Matches the output files written by <span className="font-mono">src/main.py</span>.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => downloadExcelWorkbook(result)}
              className="inline-flex w-full items-center justify-between rounded-lg bg-[#12365A] px-3.5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0E2B48]"
            >
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <FileSpreadsheet className="h-4 w-4" />
                retail_snapshot.xlsx
              </span>
              <Download className="h-3.5 w-3.5 opacity-80" />
            </button>
            <button
              type="button"
              onClick={() => downloadSnapshotPdf(result)}
              className="inline-flex w-full items-center justify-between rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
            >
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <FileText className="h-4 w-4 text-[#475569]" />
                snapshot.pdf (one page)
              </span>
              <Download className="h-3.5 w-3.5 text-[#64748B]" />
            </button>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    result.checks as unknown as Record<string, unknown>[],
                    'quality_checks.csv'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs font-medium text-[#334155] transition-colors hover:bg-[#EEF3F8] whitespace-nowrap"
              >
                quality_checks.csv
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    result.log as unknown as Record<string, unknown>[],
                    'cleaning_log.csv'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs font-medium text-[#334155] transition-colors hover:bg-[#EEF3F8] whitespace-nowrap"
              >
                cleaning_log.csv
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
