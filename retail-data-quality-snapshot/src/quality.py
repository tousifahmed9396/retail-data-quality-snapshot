"""Load the Online Retail data and run data quality checks."""
import pandas as pd

REQUIRED_COLUMNS = ['InvoiceNo', 'StockCode', 'Description', 'Quantity',
                    'InvoiceDate', 'UnitPrice', 'CustomerID', 'Country']


def load_data(path, country=None):
    """Read the dataset (.xlsx or .csv) and optionally keep one country."""
    if str(path).lower().endswith('.csv'):
        df = pd.read_csv(path, encoding='ISO-8859-1')
    else:
        df = pd.read_excel(path)

    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f'Missing columns: {missing}')

    df['InvoiceNo'] = df['InvoiceNo'].astype(str)
    df['InvoiceDate'] = pd.to_datetime(df['InvoiceDate'])

    if country:
        df = df[df['Country'] == country].reset_index(drop=True)
        if df.empty:
            raise ValueError(f'No rows found for country: {country}')
    return df


def outlier_threshold(quantity):
    """Upper limit for normal order quantity: Q3 + 3 x IQR, using positive quantities."""
    positive = quantity[quantity > 0]
    q1, q3 = positive.quantile(0.25), positive.quantile(0.75)
    return q3 + 3 * (q3 - q1)


def run_checks(df):
    """Count each data quality problem. Nothing is changed here."""
    total = len(df)
    limit = outlier_threshold(df['Quantity'])
    sale_like = (df['Quantity'] > 0) & (df['UnitPrice'] > 0)

    checks = [
        ('Total rows', total, 'Starting size of the data'),
        ('Exact duplicate rows', int(df.duplicated().sum()),
         'Double counts sales'),
        ('Missing CustomerID', int(df['CustomerID'].isna().sum()),
         'Cannot be used for customer-level analysis'),
        ('Missing Description', int(df['Description'].isna().sum()),
         'Products cannot be named in reports'),
        ('Cancelled invoices (start with C)',
         int(df['InvoiceNo'].str.startswith('C').sum()),
         'These are returns, not sales'),
        ('Quantity zero or negative', int((df['Quantity'] <= 0).sum()),
         'Not a valid sale (overlaps with cancellations)'),
        ('UnitPrice zero or negative', int((df['UnitPrice'] <= 0).sum()),
         'Not a valid sale'),
        (f'Quantity outliers (above {limit:.0f})',
         int((sale_like & (df['Quantity'] > limit)).sum()),
         'Could be bulk orders or entry errors'),
    ]
    out = pd.DataFrame(checks, columns=['Check', 'Rows', 'Why it matters'])
    out['Percent of rows'] = (out['Rows'] / total * 100).round(2)
    return out[['Check', 'Rows', 'Percent of rows', 'Why it matters']]
