"""Write the Excel workbook and the one-page PDF snapshot."""
import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt
import pandas as pd
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.styles import Font


def write_excel(path, raw, work, cancellations, checks, log, recon,
                tables, kpis, insights, summary, country):
    with pd.ExcelWriter(path, engine='openpyxl') as writer:
        raw.to_excel(writer, sheet_name='Raw', index=False)
        work.to_excel(writer, sheet_name='Clean', index=False)
        cancellations.to_excel(writer, sheet_name='Cancellations', index=False)

        checks.to_excel(writer, sheet_name='Issues Log', index=False, startrow=1)
        log.to_excel(writer, sheet_name='Issues Log', index=False,
                     startrow=len(checks) + 5)
        recon.to_excel(writer, sheet_name='Issues Log', index=False,
                       startrow=len(checks) + len(log) + 9)

        tables['monthly'].to_excel(writer, sheet_name='Monthly', index=False)
        tables['top_products'].to_excel(writer, sheet_name='Top Products', index=False)
        tables['top_customers'].to_excel(writer, sheet_name='Top Customers', index=False)

        wb = writer.book

        ws = wb['Issues Log']
        bold = Font(bold=True)
        ws.cell(row=1, column=1, value='1. Data quality checks on the raw data').font = bold
        ws.cell(row=len(checks) + 5, column=1, value='2. Cleaning rules applied').font = bold
        ws.cell(row=len(checks) + len(log) + 9, column=1,
                value='3. Reconciliation: do the totals match?').font = bold
        for col, width in zip('ABCD', (46, 16, 30, 55)):
            ws.column_dimensions[col].width = width

        snap = wb.create_sheet('Snapshot', 0)
        snap['A1'] = f'Retail Sales Snapshot: {country}'
        snap['A1'].font = Font(bold=True, size=16)
        snap['A2'] = (f"{kpis['date_from']} to {kpis['date_to']} | "
                      'Source: UCI Online Retail (public dataset)')
        snap['A4'], snap['B4'] = 'Total revenue', kpis['total_revenue']
        snap['A5'], snap['B5'] = 'Orders', kpis['orders']
        snap['A6'], snap['B6'] = 'Average order value', kpis['avg_order_value']
        for r in (4, 5, 6):
            snap.cell(row=r, column=1).font = bold
        snap['D4'] = 'Data quality'
        snap['D4'].font = bold
        snap['D5'] = f"Rows before cleaning: {summary['rows_before']:,}"
        snap['D6'] = f"Rows after cleaning: {summary['rows_after']:,}"
        snap['D7'] = f"Rows removed or moved: {summary['rows_before'] - summary['rows_after']:,}"

        snap['A8'] = 'Insights'
        snap['A8'].font = bold
        for i, text in enumerate(insights):
            snap.cell(row=9 + i, column=1, value=f'- {text}')

        ws_m, ws_p = wb['Monthly'], wb['Top Products']
        n_m, n_p = len(tables['monthly']), len(tables['top_products'])

        line = LineChart()
        line.title, line.height, line.width = 'Revenue by month', 7, 16
        line.add_data(Reference(ws_m, min_col=2, min_row=1, max_row=n_m + 1),
                      titles_from_data=True)
        line.set_categories(Reference(ws_m, min_col=1, min_row=2, max_row=n_m + 1))
        snap.add_chart(line, 'A14')

        bar = BarChart()
        bar.type = 'bar'
        bar.title, bar.height, bar.width = 'Top 10 products by revenue', 9, 16
        bar.add_data(Reference(ws_p, min_col=2, min_row=1, max_row=n_p + 1),
                     titles_from_data=True)
        bar.set_categories(Reference(ws_p, min_col=1, min_row=2, max_row=n_p + 1))
        snap.add_chart(bar, 'A30')
        snap.column_dimensions['A'].width = 28
        snap.column_dimensions['B'].width = 16
        snap.column_dimensions['D'].width = 34

        notes = wb.create_sheet('Notes')
        lines = [
            'Source: UCI Machine Learning Repository, Online Retail dataset (public).',
            f'Scope: rows for {country} only.',
            'Cleaning rules: see the Issues Log sheet (section 2).',
            'Limitations: customer-level results exclude rows with no CustomerID.',
            'Quantity outliers are flagged in the Clean sheet, not removed.',
            'This is a practice project on public data, not client work.',
        ]
        for i, text in enumerate(lines, start=1):
            notes.cell(row=i, column=1, value=text)
        notes.column_dimensions['A'].width = 90


def write_snapshot_pdf(path, country, kpis, tables, summary, insights):
    fig = plt.figure(figsize=(8.27, 11.69))

    fig.text(0.07, 0.95, f'Retail Sales Snapshot: {country}', fontsize=18, weight='bold')
    fig.text(0.07, 0.928,
             f"{kpis['date_from']} to {kpis['date_to']} | Source: UCI Online Retail (public data)",
             fontsize=9, color='#444444')

    cards = [('Total revenue', f"{kpis['total_revenue']:,.0f}"),
             ('Orders', f"{kpis['orders']:,}"),
             ('Average order value', f"{kpis['avg_order_value']:,.2f}")]
    for i, (label, value) in enumerate(cards):
        x = 0.07 + i * 0.30
        fig.text(x, 0.885, value, fontsize=20, weight='bold', color='#12365a')
        fig.text(x, 0.867, label, fontsize=9, color='#444444')

    ax1 = fig.add_axes([0.10, 0.60, 0.85, 0.22])
    m = tables['monthly']
    ax1.plot(m['Month'], m['Revenue'], marker='o', color='#12365a')
    ax1.set_title('Revenue by month', loc='left', fontsize=11)
    ax1.tick_params(axis='x', rotation=45, labelsize=8)
    ax1.tick_params(axis='y', labelsize=8)
    ax1.set_ylim(bottom=0)
    ax1.grid(alpha=0.3)

    ax2 = fig.add_axes([0.36, 0.30, 0.59, 0.24])
    t = tables['top_products'].iloc[::-1]
    labels = [d[:30] for d in t['Description']]
    ax2.barh(labels, t['Revenue'], color='#12365a')
    ax2.set_title('Top 10 products by revenue', loc='left', fontsize=11)
    ax2.tick_params(labelsize=7)

    fig.text(0.07, 0.235, 'Insights', fontsize=11, weight='bold')
    for i, text in enumerate(insights):
        fig.text(0.07, 0.213 - i * 0.024, f'- {text}', fontsize=9)

    removed = summary['rows_before'] - summary['rows_after']
    fig.text(0.07, 0.12, 'Data quality', fontsize=11, weight='bold')
    fig.text(0.07, 0.098,
             f"Rows before cleaning: {summary['rows_before']:,} | "
             f"Rows after cleaning: {summary['rows_after']:,} | "
             f"Removed or moved: {removed:,}", fontsize=9)
    fig.text(0.07, 0.074,
             'Rules: duplicates removed, cancellations separated, invalid quantity or price removed,',
             fontsize=8, color='#444444')
    fig.text(0.07, 0.058,
             'missing IDs and outliers flagged. Full log is in the workbook (Issues Log sheet).',
             fontsize=8, color='#444444')
    fig.savefig(path, format='pdf')
    plt.close(fig)
