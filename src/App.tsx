/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useMemo, useState } from 'react';
import {
  BookOpen,
  Code2,
  FolderArchive,
  LayoutDashboard,
  ListChecks,
  Menu,
  Table2,
  X,
} from 'lucide-react';
import { ExplorerView } from './components/ExplorerView';
import { GuideView } from './components/GuideView';
import { IssuesView } from './components/IssuesView';
import { PythonRepoView } from './components/PythonRepoView';
import { SnapshotView } from './components/SnapshotView';
import { downloadPythonRepoZip } from './lib/exports';
import { getUnitTestFixtureRows, parseUploadedFile, runPipeline } from './lib/pipeline';
import { REPO_FILES } from './lib/pythonFiles';
import type { PipelineResult, RawRow } from './lib/types';

type TabKey = 'snapshot' | 'issues' | 'explorer' | 'repo' | 'guide';

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'snapshot', label: 'Snapshot', icon: LayoutDashboard },
  { key: 'issues', label: 'Issues & Rules', icon: ListChecks },
  { key: 'explorer', label: 'Data Explorer', icon: Table2 },
  { key: 'repo', label: 'Python Project', icon: Code2 },
  { key: 'guide', label: 'Colab & Excel', icon: BookOpen },
];

export default function App() {
  const [tab, setTab] = useState<TabKey>('snapshot');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [allRows, setAllRows] = useState<RawRow[] | null>(null);
  const [availableCountries, setAvailableCountries] = useState<string[]>([]);
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [sourceKind, setSourceKind] = useState<'upload' | 'unit-test-fixture'>('upload');
  const [result, setResult] = useState<PipelineResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);
  const [githubUsername, setGithubUsername] = useState('');

  const readmeContent = useMemo(() => {
    const user = githubUsername.trim() || 'YOUR-USERNAME';
    const base = REPO_FILES.find((f) => f.path === 'README.md')?.content ?? '';
    let updated = base.replace(/YOUR-USERNAME/g, user);

    if (result && result.sourceKind === 'upload') {
      const dup = result.log.find((l) => l.Issue === 'Exact duplicate rows')?.['Rows affected'] ?? 0;
      const cancel = result.log.find((l) => l.Issue === 'Cancelled invoices')?.['Rows affected'] ?? 0;
      const invalidQty =
        result.log.find((l) => l.Issue === 'Quantity zero or negative (not cancellations)')?.['Rows affected'] ?? 0;
      const invalidPrice =
        result.log.find((l) => l.Issue === 'UnitPrice zero or negative')?.['Rows affected'] ?? 0;
      const noId = result.log.find((l) => l.Issue === 'Missing CustomerID')?.['Rows affected'] ?? 0;
      const noIdShare =
        result.kpis.total_revenue > 0
          ? ((result.kpis.revenue_without_customer_id / result.kpis.total_revenue) * 100).toFixed(1)
          : '0.0';

      const resultsBlock = [
        `## Results (${result.country}, ${result.kpis.date_from} to ${result.kpis.date_to})`,
        `- Rows before cleaning: ${result.summary.rows_before.toLocaleString('en-US')}   Rows after cleaning: ${result.summary.rows_after.toLocaleString('en-US')}`,
        `- Duplicates removed: ${dup.toLocaleString('en-US')}   Cancellations moved: ${cancel.toLocaleString('en-US')}   Invalid rows removed: ${(invalidQty + invalidPrice).toLocaleString('en-US')}`,
        `- Rows with no CustomerID: ${noId.toLocaleString('en-US')} (${noIdShare}% of revenue)`,
        `- Total revenue: ${result.kpis.total_revenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}   Orders: ${result.kpis.orders.toLocaleString('en-US')}   Average order value: ${result.kpis.avg_order_value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        `- Reconciliation: ${result.reconPassed ? 'all totals matched' : 'FAILED — inspect Issues Log'}`,
      ].join('\n');

      updated = updated.replace(/## Results \(France, \[dates\]\)[\s\S]*?- Reconciliation: all totals matched/, resultsBlock);
    }

    return updated;
  }, [githubUsername, result]);

  const handleFileSelected = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const { rows, countries } = await parseUploadedFile(file);
      const preferredCountry = countries.includes('France') ? 'France' : countries[0];
      const pipelineResult = runPipeline(rows, preferredCountry, file.name, 'upload', countries);
      setAllRows(rows);
      setAvailableCountries(countries);
      setSourceLabel(file.name);
      setSourceKind('upload');
      setResult(pipelineResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the uploaded file.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadFixture = () => {
    setError(null);
    const fixture = getUnitTestFixtureRows();
    const pipelineResult = runPipeline(
      fixture,
      'France',
      'tests/test_pipeline.py',
      'unit-test-fixture',
      ['France']
    );
    setAllRows(fixture);
    setAvailableCountries(['France']);
    setSourceLabel('tests/test_pipeline.py');
    setSourceKind('unit-test-fixture');
    setResult(pipelineResult);
    setTab('snapshot');
  };

  const handleCountryChange = (nextCountry: string) => {
    if (!allRows) return;
    setError(null);
    try {
      const pipelineResult = runPipeline(
        allRows,
        nextCountry,
        sourceLabel,
        sourceKind,
        availableCountries
      );
      setResult(pipelineResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to switch country.');
    }
  };

  const handleDownloadZip = async () => {
    setZipping(true);
    try {
      await downloadPythonRepoZip(REPO_FILES, readmeContent);
    } finally {
      setZipping(false);
    }
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.key === tab)?.label ?? 'Snapshot';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E2E8F0] lg:bg-white">
        <div className="flex h-16 items-center border-b border-[#E2E8F0] px-6">
          <span className="font-display text-[15px] font-bold tracking-tight text-[#12365A] whitespace-nowrap">
            Retail DQ Snapshot
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EEF3F8] text-[#12365A]'
                    : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#12365A]' : 'text-[#64748B]'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E2E8F0] p-4 text-xs leading-relaxed text-[#64748B]">
          <p className="font-medium text-[#334155]">Practice Data Project</p>
          <p className="mt-1">
            Built from the Retail Data Quality Snapshot guide for the UCI Online Retail dataset (Dataset 352).
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative flex h-full w-64 flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] px-5">
              <span className="font-display text-sm font-bold text-[#12365A]">
                Retail DQ Snapshot
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setTab(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#EEF3F8] text-[#12365A]'
                        : 'text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 lg:h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-[#475569] hover:bg-[#F1F5F9] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="hidden sm:inline text-[#64748B]">Retail Data Quality Snapshot</span>
              <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#0F172A] truncate">{activeNavLabel}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={zipping}
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-2 rounded-lg bg-[#12365A] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0E2B48] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <FolderArchive className="h-3.5 w-3.5" />
            {zipping ? 'Preparing...' : 'Download Python Repo'}
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {tab === 'snapshot' && (
            <SnapshotView
              result={result}
              loading={loading}
              error={error}
              onFileSelected={handleFileSelected}
              onLoadFixture={handleLoadFixture}
              onCountryChange={handleCountryChange}
              onNavigate={(next) => setTab(next)}
            />
          )}
          {tab === 'issues' && <IssuesView result={result} onLoadFixture={handleLoadFixture} />}
          {tab === 'explorer' && <ExplorerView result={result} onLoadFixture={handleLoadFixture} />}
          {tab === 'repo' && <PythonRepoView customReadme={readmeContent} />}
          {tab === 'guide' && (
            <GuideView
              result={result}
              githubUsername={githubUsername}
              onGithubUsernameChange={setGithubUsername}
              readmeContent={readmeContent}
            />
          )}
        </main>
      </div>
    </div>
  );
}
