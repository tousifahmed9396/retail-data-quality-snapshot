"""Apply the cleaning rules and record every decision in a log."""
import pandas as pd

from src.quality import outlier_threshold


def clean(df):
    """Return (clean sales rows, cancellations, cleaning log, summary).

    Rules run in a fixed order, so the counts in the log add up.
    """
    log = []

    def record(issue, rows, action, reason):
        log.append({'Issue': issue, 'Rows affected': int(rows),
                    'Action': action, 'Reason': reason})

    work = df.copy()
    rows_before = len(work)

    # 1. Exact duplicates
    n = len(work)
    work = work.drop_duplicates()
    record('Exact duplicate rows', n - len(work), 'Removed',
           'Duplicates double count sales')

    # 2. Cancelled invoices go to their own table
    is_cancel = work['InvoiceNo'].str.startswith('C')
    cancellations = work[is_cancel].copy()
    work = work[~is_cancel]
    record('Cancelled invoices', len(cancellations),
           'Moved to Cancellations sheet', 'Returns are not sales')

    # 3. Zero or negative quantity (not already handled as cancellations)
    n = len(work)
    work = work[work['Quantity'] > 0]
    record('Quantity zero or negative (not cancellations)', n - len(work),
           'Removed', 'Not a valid sale')

    # 4. Zero or negative price
    n = len(work)
    work = work[work['UnitPrice'] > 0]
    record('UnitPrice zero or negative', n - len(work),
           'Removed', 'Not a valid sale')

    work = work.copy()

    # 5. Missing description
    missing_desc = int(work['Description'].isna().sum())
    work['Description'] = work['Description'].fillna('UNKNOWN')
    record('Missing Description', missing_desc, "Filled with 'UNKNOWN'",
           'Row is still a valid sale')

    # 6. Missing customer ID: keep, but flag
    work['HasCustomerID'] = work['CustomerID'].notna()
    record('Missing CustomerID', int((~work['HasCustomerID']).sum()),
           'Kept and flagged',
           'Valid sale, but excluded from customer-level results')

    # 7. Revenue and quantity outliers: keep, but flag
    work['Revenue'] = (work['Quantity'] * work['UnitPrice']).round(2)
    limit = outlier_threshold(work['Quantity'])
    work['QuantityOutlier'] = work['Quantity'] > limit
    record(f'Quantity outliers (above {limit:.0f})',
           int(work['QuantityOutlier'].sum()), 'Kept and flagged',
           'May be genuine bulk orders; review before removing')

    work = work.reset_index(drop=True)
    summary = {'rows_before': rows_before, 'rows_after': len(work)}
    return work, cancellations, pd.DataFrame(log), summary
