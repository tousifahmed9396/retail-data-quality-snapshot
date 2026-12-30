# Retail Data Quality Snapshot

![tests](https://github.com/YOUR-USERNAME/retail-data-quality-snapshot/actions/workflows/tests.yml/badge.svg)

A practice project that checks, cleans and summarises a public retail dataset, and produces a one-page customer snapshot. It uses public data and is not client work.

## What it does
- Runs 8 data quality checks on the raw data (duplicates, missing values, cancellations, invalid quantity or price, outliers).
- Cleans the data with 7 documented rules, in a fixed order, and logs every decision.
- Builds monthly, product and customer summaries and proves that all totals reconcile.
- Writes an Excel workbook and a one-page PDF snapshot.

## Results (France, [dates])
- Rows before cleaning: [X]   Rows after cleaning: [Y]
- Duplicates removed: [A]   Cancellations moved: [B]   Invalid rows removed: [C]
- Rows with no CustomerID: [D] ([E]% of revenue)
- Total revenue: [F]   Orders: [G]   Average order value: [H]
- Reconciliation: all totals matched

## Data
UCI Machine Learning Repository, Online Retail dataset. [Add the link (https://archive.ics.uci.edu/dataset/352/online+retail) and licence note from the dataset page.]

## How to run
```bash
pip install -r requirements.txt
python -m src.main --input "Online Retail.xlsx" --country France
pytest -q
```

## Cleaning rules
| # | Issue | Action | Reason |
| --- | --- | --- | --- |
| 1 | Exact duplicate rows | Removed | [Explain in your own words: a repeated row counts the same sale twice.] |
| 2 | Cancelled invoices (InvoiceNo starts with C) | Moved to Cancellations sheet | [Explain in your own words: returns are not sales, but the record is preserved.] |
| 3 | Quantity zero or negative (not cancellations) | Removed | [Explain in your own words: not a valid sale.] |
| 4 | UnitPrice zero or negative | Removed | [Explain in your own words: not a valid sale.] |
| 5 | Missing Description | Filled with 'UNKNOWN' | [Explain in your own words: row is still a valid sale.] |
| 6 | Missing CustomerID | Kept and flagged (`HasCustomerID = False`) | [Explain in your own words: valid sale, excluded from customer-level results.] |
| 7 | Quantity outliers (above Q3 + 3 x IQR) | Kept and flagged (`QuantityOutlier = True`) | [Explain in your own words: may be genuine bulk orders; review before removing.] |

## What I checked by hand
[Explain the three numbers you verified in Excel and what you found:]
1. Raw row count: `=COUNTA(Raw!A:A)-1` compared with Rows before cleaning in Issues Log.
2. Duplicates: Data -> Remove Duplicates (all columns) on a copy of Raw compared with Exact duplicate rows in the cleaning log.
3. Total revenue: `=SUM(Clean!J:J)` compared with Total revenue on the Snapshot sheet.

## Limitations
- Customer-level results leave out rows with no CustomerID.
- Quantity outliers are flagged, not removed.
- Only one country is analysed per run.

## Lessons learned
[Two or three real things that went wrong or surprised you, and how you fixed them.]
