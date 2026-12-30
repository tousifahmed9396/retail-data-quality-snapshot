import React from 'react';
import { CheckCircle2, AlertCircle, FlaskConical } from 'lucide-react';
import type { PipelineResult } from '../lib/types';

interface IssuesViewProps {
  result: PipelineResult | null;
  onLoadFixture: () => void;
}

const RULE_SPEC = [
  {
    num: 1,
    issue: 'Exact duplicate rows',
    action: 'Removed',
    reason: 'A repeated row counts the same sale twice.',
  },
  {
    num: 2,
    issue: 'Cancelled invoices (InvoiceNo starts with C)',
    action: 'Moved to Cancellations sheet',
    reason: 'Returns are not sales, but the information is kept.',
  },
  {
    num: 3,
    issue: 'Quantity zero or negative (not cancellations)',
    action: 'Removed',
    reason: 'Not a valid sale.',
  },
  {
    num: 4,
    issue: 'UnitPrice zero or negative',
    action: 'Removed',
    reason: 'Not a valid sale.',
  },
  {
    num: 5,
    issue: 'Missing Description',
    action: "Filled with 'UNKNOWN'",
    reason: 'The row is still a valid sale.',
  },
  {
    num: 6,
    issue: 'Missing CustomerID',
    action: 'Kept and flagged (HasCustomerID = False)',
    reason: 'A valid sale, but customer-level results cannot use it.',
  },
  {
    num: 7,
    issue: 'Quantity outliers (above Q3 + 3 × IQR)',
    action: 'Kept and flagged (QuantityOutlier = True)',
    reason: 'May be genuine bulk orders. Review before removing.',
  },
];

export const IssuesView: React.FC<IssuesViewProps> = ({ result, onLoadFixture }) => {
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Issues Log and Cleaning Rules
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Mirrors the three sections of the <span className="font-mono">Issues Log</span> Excel sheet. Rules execute
            in fixed order so every row change adds up once.
          </p>
        </div>
        {!result && (
          <button
            type="button"
            onClick={onLoadFixture}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            <FlaskConical className="h-4 w-4 text-[#475569]" />
            Load 7-Row Unit Test Fixture
          </button>
        )}
      </div>

      {!result ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="border-b border-[#E2E8F0] px-5 py-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Documented cleaning rule order (reference)
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Upload a dataset on the Snapshot view to populate live check counts, cleaning log numbers, and
              reconciliation proofs.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                <tr>
                  <th className="px-5 py-3 w-12">#</th>
                  <th className="px-5 py-3">Issue</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {RULE_SPEC.map((rule) => (
                  <tr key={rule.num} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3 font-mono text-xs text-[#64748B] tabular-nums">{rule.num}</td>
                    <td className="px-5 py-3 font-medium text-[#0F172A]">{rule.issue}</td>
                    <td className="px-5 py-3 text-[#334155]">{rule.action}</td>
                    <td className="px-5 py-3 text-[#475569]">{rule.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* Section 1: Data quality checks on raw data */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] px-5 py-4">
              <h2 className="text-base font-semibold text-[#0F172A]">
                1. Data quality checks on the raw data
              </h2>
              <span className="text-xs text-[#64748B] tabular-nums">
                Nothing is changed here · IQR upper limit:{' '}
                {Number.isFinite(result.outlierLimitRaw) ? result.outlierLimitRaw.toFixed(0) : 'N/A'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <tr>
                    <th className="px-5 py-3">Check</th>
                    <th className="px-5 py-3 text-right">Rows</th>
                    <th className="px-5 py-3 text-right">Percent of rows</th>
                    <th className="px-5 py-3">Why it matters</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {result.checks.map((row) => (
                    <tr key={row.Check} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-medium text-[#0F172A]">{row.Check}</td>
                      <td className="px-5 py-3 text-right font-mono text-[#0F172A] tabular-nums">
                        {row.Rows.toLocaleString('en-US')}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[#475569] tabular-nums">
                        {row['Percent of rows'].toFixed(2)}%
                      </td>
                      <td className="px-5 py-3 text-[#475569]">{row['Why it matters']}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 2: Cleaning rules applied */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] px-5 py-4">
              <h2 className="text-base font-semibold text-[#0F172A]">2. Cleaning rules applied</h2>
              <span className="text-xs text-[#64748B] tabular-nums">
                Rows before: {result.summary.rows_before.toLocaleString('en-US')} → Rows after:{' '}
                {result.summary.rows_after.toLocaleString('en-US')}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <tr>
                    <th className="px-5 py-3 w-10">#</th>
                    <th className="px-5 py-3">Issue</th>
                    <th className="px-5 py-3 text-right">Rows affected</th>
                    <th className="px-5 py-3">Action</th>
                    <th className="px-5 py-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {result.log.map((row, idx) => (
                    <tr key={row.Issue} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-mono text-xs text-[#64748B] tabular-nums">{idx + 1}</td>
                      <td className="px-5 py-3 font-medium text-[#0F172A]">{row.Issue}</td>
                      <td className="px-5 py-3 text-right font-mono text-[#0F172A] tabular-nums">
                        {row['Rows affected'].toLocaleString('en-US')}
                      </td>
                      <td className="px-5 py-3 text-[#334155]">{row.Action}</td>
                      <td className="px-5 py-3 text-[#475569]">{row.Reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 3: Reconciliation */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] px-5 py-4">
              <h2 className="text-base font-semibold text-[#0F172A]">
                3. Reconciliation: do the totals match?
              </h2>
              <span className="text-xs text-[#64748B]">Tolerance: ±0.05 (rounding)</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <tr>
                    <th className="px-5 py-3">Check</th>
                    <th className="px-5 py-3 text-right">Expected</th>
                    <th className="px-5 py-3 text-right">Actual</th>
                    <th className="px-5 py-3 text-right">Match</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {result.recon.map((row) => (
                    <tr key={row.Check} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-medium text-[#0F172A]">{row.Check}</td>
                      <td className="px-5 py-3 text-right font-mono text-[#0F172A] tabular-nums">
                        {row.Expected.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[#0F172A] tabular-nums">
                        {row.Actual.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span
                          className={`inline-flex items-center justify-end gap-1.5 font-mono text-xs font-semibold ${
                            row.Match === 'YES' ? 'text-[#15803D]' : 'text-[#DC2626]'
                          }`}
                        >
                          {row.Match === 'YES' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5" />
                          )}
                          {row.Match}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
