"""Build the pivot-style tables, headline numbers and the accuracy checks."""
import math

import pandas as pd


def build_tables(work):
    """Return (tables, kpis, insights) from the clean sales rows."""
    monthly = (work.groupby(work['InvoiceDate'].dt.to_period('M'))['Revenue']
               .sum().round(2))
    monthly.index = monthly.index.astype(str)
    monthly = monthly.reset_index()
    monthly.columns = ['Month', 'Revenue']

    products_all = (work.groupby('Description')['Revenue'].sum().round(2)
                    .sort_values(ascending=False).reset_index())
    customers_all = (work.dropna(subset=['CustomerID'])
                     .groupby('CustomerID')['Revenue'].sum().round(2)
                     .sort_values(ascending=False).reset_index())
    customers_all['CustomerID'] = customers_all['CustomerID'].astype(int)

    tables = {
        'monthly': monthly,
        'products_all': products_all,
        'customers_all': customers_all,
        'top_products': products_all.head(10),
        'top_customers': customers_all.head(10),
    }

    total = round(float(work['Revenue'].sum()), 2)
    orders = int(work['InvoiceNo'].nunique())
    kpis = {
        'total_revenue': total,
        'orders': orders,
        'avg_order_value': round(total / orders, 2),
        'date_from': work['InvoiceDate'].min().strftime('%Y-%m-%d'),
        'date_to': work['InvoiceDate'].max().strftime('%Y-%m-%d'),
        'revenue_without_customer_id': round(float(
            work.loc[~work['HasCustomerID'], 'Revenue'].sum()), 2),
    }

    peak = monthly.loc[monthly['Revenue'].idxmax()]
    top10_share = tables['top_products']['Revenue'].sum() / total * 100
    no_id_share = kpis['revenue_without_customer_id'] / total * 100
    insights = [
        f"Revenue peaks in {peak['Month']} at {peak['Revenue']:,.0f}.",
        f"The top 10 products make up {top10_share:.1f}% of revenue.",
        f"{no_id_share:.1f}% of revenue has no CustomerID, so customer-level "
        "results leave it out.",
    ]
    return tables, kpis, insights


def reconcile(work, tables, kpis):
    """Totals from every table must match the clean data. Raise if not."""
    total = float(work['Revenue'].sum())
    results = [
        ('Monthly table total', total, float(tables['monthly']['Revenue'].sum())),
        ('Product table total', total, float(tables['products_all']['Revenue'].sum())),
        ('Customer table + no-ID revenue', total,
         float(tables['customers_all']['Revenue'].sum())
         + kpis['revenue_without_customer_id']),
    ]
    rows = []
    for name, expected, actual in results:
        ok = math.isclose(expected, actual, abs_tol=0.05)
        rows.append({'Check': name, 'Expected': round(expected, 2),
                     'Actual': round(actual, 2), 'Match': 'YES' if ok else 'NO'})
    table = pd.DataFrame(rows)
    if (table['Match'] == 'NO').any():
        raise AssertionError('Reconciliation failed:\n' + table.to_string())
    return table
