import pandas as pd
import pytest

from src.analysis import build_tables, reconcile
from src.clean import clean
from src.quality import run_checks


@pytest.fixture
def sample():
    rows = [
        # InvoiceNo, StockCode, Description, Quantity, InvoiceDate, UnitPrice, CustomerID, Country
        ('1001', 'A', 'MUG', 2, '2011-01-05', 3.0, 1.0, 'France'),
        ('1001', 'A', 'MUG', 2, '2011-01-05', 3.0, 1.0, 'France'),      # exact duplicate
        ('1002', 'B', 'LAMP', 1, '2011-02-10', 10.0, None, 'France'),   # missing customer
        ('C1003', 'A', 'MUG', -1, '2011-02-11', 3.0, 1.0, 'France'),    # cancellation
        ('1004', 'C', None, 5, '2011-03-01', 0.0, 2.0, 'France'),       # zero price
        ('1005', 'D', 'BOWL', 0, '2011-03-02', 4.0, 2.0, 'France'),     # zero quantity
        ('1006', 'E', 'PLATE', 4, '2011-03-03', 2.5, 3.0, 'France'),
    ]
    cols = ['InvoiceNo', 'StockCode', 'Description', 'Quantity', 'InvoiceDate',
            'UnitPrice', 'CustomerID', 'Country']
    df = pd.DataFrame(rows, columns=cols)
    df['InvoiceDate'] = pd.to_datetime(df['InvoiceDate'])
    return df


def test_checks_count_each_problem(sample):
    checks = run_checks(sample).set_index('Check')['Rows']
    assert checks['Total rows'] == 7
    assert checks['Exact duplicate rows'] == 1
    assert checks['Missing CustomerID'] == 1
    assert checks['Cancelled invoices (start with C)'] == 1


def test_clean_applies_rules_in_order(sample):
    work, cancellations, log, summary = clean(sample)
    counts = log.set_index('Issue')['Rows affected']
    assert counts['Exact duplicate rows'] == 1
    assert counts['Cancelled invoices'] == 1
    assert counts['Missing CustomerID'] == 1
    assert counts['UnitPrice zero or negative'] == 1
    assert summary['rows_before'] == 7
    assert summary['rows_after'] == 3
    assert len(cancellations) == 1
    assert (work['Revenue'] > 0).all()


def test_reconciliation_passes_on_clean_data(sample):
    work, _, _, _ = clean(sample)
    tables, kpis, _ = build_tables(work)
    recon = reconcile(work, tables, kpis)
    assert (recon['Match'] == 'YES').all()


def test_reconciliation_fails_when_a_total_is_wrong(sample):
    work, _, _, _ = clean(sample)
    tables, kpis, _ = build_tables(work)
    tables['monthly'].loc[0, 'Revenue'] += 100
    with pytest.raises(AssertionError):
        reconcile(work, tables, kpis)
