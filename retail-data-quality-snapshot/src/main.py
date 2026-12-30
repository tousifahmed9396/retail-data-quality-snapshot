"""Run the whole pipeline: load, check, clean, analyse, report."""
import argparse
from pathlib import Path

from src.analysis import build_tables, reconcile
from src.clean import clean
from src.quality import load_data, run_checks
from src.report import write_excel, write_snapshot_pdf


def main():
    parser = argparse.ArgumentParser(description='Retail data quality snapshot')
    parser.add_argument('--input', required=True, help='Path to Online Retail .xlsx or .csv')
    parser.add_argument('--country', default='France', help='Country to analyse')
    parser.add_argument('--outdir', default='outputs')
    args = parser.parse_args()

    out = Path(args.outdir)
    out.mkdir(exist_ok=True)

    raw = load_data(args.input, args.country)
    checks = run_checks(raw)
    work, cancellations, log, summary = clean(raw)
    tables, kpis, insights = build_tables(work)
    recon = reconcile(work, tables, kpis)

    write_excel(out / 'retail_snapshot.xlsx', raw, work, cancellations, checks,
                log, recon, tables, kpis, insights, summary, args.country)
    write_snapshot_pdf(out / 'snapshot.pdf', args.country, kpis, tables,
                       summary, insights)
    checks.to_csv(out / 'quality_checks.csv', index=False)
    log.to_csv(out / 'cleaning_log.csv', index=False)

    print('--- Data quality checks (raw data) ---')
    print(checks.to_string(index=False))
    print('\n--- Cleaning log ---')
    print(log[['Issue', 'Rows affected', 'Action']].to_string(index=False))
    print('\n--- Reconciliation ---')
    print(recon.to_string(index=False))
    print('\n--- Headline numbers ---')
    print(f"Rows before: {summary['rows_before']:,} after: {summary['rows_after']:,}")
    print(f"Total revenue: {kpis['total_revenue']:,.2f}")
    print(f"Orders: {kpis['orders']:,} Average order value: {kpis['avg_order_value']:,.2f}")
    print(f'\nFiles written to {out}/')


if __name__ == '__main__':
    main()
