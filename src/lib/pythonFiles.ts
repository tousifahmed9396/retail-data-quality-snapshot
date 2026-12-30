import testsYml from '../../retail-data-quality-snapshot/.github/workflows/tests.yml?raw';
import pytestIni from '../../retail-data-quality-snapshot/pytest.ini?raw';
import readmeMd from '../../retail-data-quality-snapshot/README.md?raw';
import requirementsTxt from '../../retail-data-quality-snapshot/requirements.txt?raw';
import analysisPy from '../../retail-data-quality-snapshot/src/analysis.py?raw';
import cleanPy from '../../retail-data-quality-snapshot/src/clean.py?raw';
import mainPy from '../../retail-data-quality-snapshot/src/main.py?raw';
import qualityPy from '../../retail-data-quality-snapshot/src/quality.py?raw';
import reportPy from '../../retail-data-quality-snapshot/src/report.py?raw';
import testPipelinePy from '../../retail-data-quality-snapshot/tests/test_pipeline.py?raw';
import type { RepoFileEntry } from './types';

const gitignoreContent = `.venv/
__pycache__/
.pytest_cache/
data/*.xlsx
data/*.csv
outputs/
`;

export const REPO_FILES: RepoFileEntry[] = [
  {
    path: 'src/quality.py',
    folder: 'src/',
    name: 'quality.py',
    language: 'python',
    description: 'Loads .xlsx or .csv data, filters country, computes Q3 + 3×IQR threshold, and runs the 8 checks.',
    content: qualityPy,
  },
  {
    path: 'src/clean.py',
    folder: 'src/',
    name: 'clean.py',
    language: 'python',
    description: 'Applies the 7 cleaning rules in fixed order and logs every decision.',
    content: cleanPy,
  },
  {
    path: 'src/analysis.py',
    folder: 'src/',
    name: 'analysis.py',
    language: 'python',
    description: 'Builds monthly, product, and customer tables, KPIs, insights, and runs reconciliation.',
    content: analysisPy,
  },
  {
    path: 'src/report.py',
    folder: 'src/',
    name: 'report.py',
    language: 'python',
    description: 'Writes retail_snapshot.xlsx (with native openpyxl charts) and one-page snapshot.pdf.',
    content: reportPy,
  },
  {
    path: 'src/main.py',
    folder: 'src/',
    name: 'main.py',
    language: 'python',
    description: 'CLI entry point orchestrating load, check, clean, analyse, reconcile, and report.',
    content: mainPy,
  },
  {
    path: 'src/__init__.py',
    folder: 'src/',
    name: '__init__.py',
    language: 'python',
    description: 'Empty package marker file for src/.',
    content: '',
  },
  {
    path: 'tests/test_pipeline.py',
    folder: 'tests/',
    name: 'test_pipeline.py',
    language: 'python',
    description: 'Unit tests verifying quality checks, rule order, passing reconciliation, and failure detection.',
    content: testPipelinePy,
  },
  {
    path: 'tests/__init__.py',
    folder: 'tests/',
    name: '__init__.py',
    language: 'python',
    description: 'Empty package marker file for tests/.',
    content: '',
  },
  {
    path: '.github/workflows/tests.yml',
    folder: '.github/workflows/',
    name: 'tests.yml',
    language: 'yaml',
    description: 'GitHub Actions workflow running pytest -q on every push and pull request.',
    content: testsYml,
  },
  {
    path: 'requirements.txt',
    folder: '/',
    name: 'requirements.txt',
    language: 'text',
    description: 'Python dependencies: pandas, openpyxl, matplotlib, pytest.',
    content: requirementsTxt,
  },
  {
    path: 'pytest.ini',
    folder: '/',
    name: 'pytest.ini',
    language: 'ini',
    description: 'Adds repository root to pythonpath for pytest imports.',
    content: pytestIni,
  },
  {
    path: '.gitignore',
    folder: '/',
    name: '.gitignore',
    language: 'text',
    description: 'Prevents committing virtualenvs, caches, datasets, and generated outputs.',
    content: gitignoreContent,
  },
  {
    path: 'README.md',
    folder: '/',
    name: 'README.md',
    language: 'markdown',
    description: 'Section 7 README template ready for your verified numbers and GitHub badge.',
    content: readmeMd,
  },
];

export const SENIOR_REVIEW_NOTES = [
  {
    title: 'Exact fidelity preserved in Section 5 files',
    severity: 'Note',
    file: 'retail-data-quality-snapshot/',
    detail:
      'Every Python module, workflow file, and test matches Section 5 of the project guide verbatim so your GitHub repo and Colab instructions work out of the box.',
  },
  {
    title: 'InvoiceNo whitespace trimming',
    severity: 'Observation',
    file: 'src/quality.py:19',
    detail:
      "df['InvoiceNo'].astype(str) works for standard UCI Online Retail exports, though adding .str.strip() protects against stray leading spaces before checking startswith('C').",
  },
  {
    title: 'Empty positive-quantity edge case',
    severity: 'Observation',
    file: 'src/quality.py:30',
    detail:
      'outlier_threshold() assumes at least one positive quantity exists; if all rows in a filtered subset were returns, quantile() would return NaN.',
  },
  {
    title: 'Explicit assertion for Rule 3 in unit tests',
    severity: 'Observation',
    file: 'tests/test_pipeline.py:37',
    detail:
      "test_clean_applies_rules_in_order verifies duplicates, cancellations, missing CustomerID, and zero price explicitly, while zero quantity is verified indirectly through summary['rows_after'] == 3.",
  },
  {
    title: 'CustomerID integer cast with CSV inputs',
    severity: 'Observation',
    file: 'src/analysis.py:20',
    detail:
      'customers_all["CustomerID"].astype(int) is clean for numeric UCI IDs (e.g., 12583.0), assuming non-numeric strings do not appear in custom CSV files.',
  },
];

export const INTERVIEW_QUESTIONS = [
  {
    question: '1. Why did you move cancellations to a separate sheet instead of deleting them?',
    answer:
      'Cancellations (InvoiceNo starting with C) are real customer returns, not corrupt data. Separating them keeps gross sales clean while preserving return records for credit reconciliation, return-rate analysis, and audit trails.',
  },
  {
    question: '2. Why keep rows with no CustomerID? What does that do to your customer results?',
    answer:
      'A missing CustomerID does not make the sale invalid — the revenue and product quantity still happened (often guest checkouts). Keeping and flagging them with HasCustomerID = False preserves accurate total revenue, while customer-level rankings explicitly exclude them and state the unattributed revenue share.',
  },
  {
    question: '3. How did you decide what counts as an outlier? Would you remove them? Who would you ask first?',
    answer:
      'The pipeline uses Tukey’s extreme-outlier fence (Q3 + 3 × IQR) computed on positive quantities only. Outliers are flagged (QuantityOutlier = True), never auto-deleted, because large quantities in retail often represent legitimate wholesale or bulk orders. Confirm with the business/account owner or sales operations before excluding any row.',
  },
  {
    question: '4. What does reconciliation mean, and what happened when a total did not match?',
    answer:
      'Reconciliation independently proves that every summary table (Monthly, Product, and Customer plus no-ID revenue) sums back to the cleaned line-item total within 0.05 tolerance for rounding. In src/analysis.py, any mismatch raises an AssertionError so inaccurate extracts can never ship silently.',
  },
  {
    question: '5. How would you explain the snapshot to a customer who is not technical?',
    answer:
      'Lead with the three headline numbers (revenue, orders, average order value), the peak month and top-10 product concentration, and one plain-English caveat about guest orders without IDs. Present the data cleaning as a transparent funnel from starting rows to valid sales rows, with returns preserved separately.',
  },
  {
    question: '6. If a customer said your revenue number is wrong, how would you investigate?',
    answer:
      'Check scope first (country filter and date range), then compare against the Raw row count and Issues Log. Confirm whether the customer included cancellations, zero-price adjustments, or exact duplicates, and trace down to specific InvoiceNo entries using the Clean and Cancellations sheets.',
  },
  {
    question: '7. How do you decide the order in which cleaning rules run, and why does it matter?',
    answer:
      'Rule order determines how overlapping problems are counted so every row drop is accounted for once. Exact duplicates are removed first so duplicate cancellations are not double-counted; cancellations are separated next before applying the remaining zero/negative quantity filter; and missing descriptions/IDs/outliers are handled last on valid sales only.',
  },
  {
    question: '8. What would you automate next?',
    answer:
      'Parameterized multi-country batch runs, automated schema-drift alerts, checking for StockCodes mapped to multiple Descriptions (prompt 6.5 in the guide), scheduled freshness checks, and automated email/cloud delivery once reconciliation passes.',
  },
];
