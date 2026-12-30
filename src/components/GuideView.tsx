import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Download } from 'lucide-react';
import { downloadTextFile } from '../lib/exports';
import { INTERVIEW_QUESTIONS } from '../lib/pythonFiles';
import type { PipelineResult } from '../lib/types';

interface GuideViewProps {
  result: PipelineResult | null;
  githubUsername: string;
  onGithubUsernameChange: (username: string) => void;
  readmeContent: string;
}

const STORAGE_KEY = 'rdqs_excel_checks_v1';

function loadChecks(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export const GuideView: React.FC<GuideViewProps> = ({
  result,
  githubUsername,
  onGithubUsernameChange,
  readmeContent,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>(loadChecks);
  const [openQuestion, setOpenQuestion] = useState<number | null>(0);

  const safeUser = githubUsername.trim() || 'YOUR-USERNAME';

  const colabCells = useMemo(
    () => [
      {
        id: 'cell-1',
        title: 'Cell 1 — Clone repository and install dependencies',
        code: `!git clone https://github.com/${safeUser}/retail-data-quality-snapshot.git\n%cd retail-data-quality-snapshot\n!pip install -q -r requirements.txt`,
      },
      {
        id: 'cell-2',
        title: 'Cell 2 — Upload Online Retail.xlsx',
        code: `from google.colab import files\nuploaded = files.upload()`,
      },
      {
        id: 'cell-3',
        title: 'Cell 3 — Run unit tests and pipeline for France',
        code: `!python -m pytest -q\n!python -m src.main --input "Online Retail.xlsx" --country France`,
      },
      {
        id: 'cell-4',
        title: 'Cell 4 — Download generated outputs.zip',
        code: `!zip -r outputs.zip outputs\nfrom google.colab import files\nfiles.download("outputs.zip")`,
      },
    ],
    [safeUser]
  );

  const excelChecks = useMemo(() => {
    const dupRow = result?.log.find((l) => l.Issue === 'Exact duplicate rows');
    return [
      {
        id: 'raw-count',
        check: 'Raw row count',
        how: 'Open Online Retail.xlsx, filter Country = France, and read row count at bottom left — or on the Raw sheet use =COUNTA(Raw!A:A)-1.',
        formula: '=COUNTA(Raw!A:A)-1',
        expected: result ? result.summary.rows_before.toLocaleString('en-US') : 'Rows before cleaning (Issues Log)',
      },
      {
        id: 'duplicates',
        check: 'Exact duplicate rows',
        how: 'Copy the Raw sheet to a new tab. Select all, click Data → Remove Duplicates (all columns). Compare the count Excel reports.',
        formula: 'Data → Remove Duplicates (all columns)',
        expected: result && dupRow ? dupRow['Rows affected'].toLocaleString('en-US') : 'Exact duplicate rows (Cleaning Log)',
      },
      {
        id: 'total-revenue',
        check: 'Total revenue',
        how: 'In the Clean sheet, sum column J (Revenue). Compare with Total revenue on the Snapshot sheet.',
        formula: '=SUM(Clean!J:J)',
        expected: result
          ? result.kpis.total_revenue.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })
          : 'Total revenue (Snapshot sheet)',
      },
    ];
  }, [result]);

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
  };

  const toggleCheck = (id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          Colab Runner, Excel Verification & README
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#475569]">
          Run the real UCI dataset in Google Colab, verify three headline numbers independently in Excel, and export a
          ready-to-commit README.md.
        </p>
      </div>

      {/* Google Colab Cells */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Google Colab cells (Step 4)</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Enter your GitHub username to fill the clone URL and README badge automatically.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#475569]">
            <span className="whitespace-nowrap">GitHub username</span>
            <input
              type="text"
              value={githubUsername}
              onChange={(e) => onGithubUsernameChange(e.target.value)}
              placeholder="YOUR-USERNAME"
              className="w-40 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A] focus:border-[#12365A] focus:outline-none"
            />
          </label>
        </div>

        <div className="divide-y divide-[#F1F5F9]">
          {colabCells.map((cell) => (
            <div key={cell.id} className="px-5 py-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#334155]">{cell.title}</p>
                <button
                  type="button"
                  onClick={() => copyText(cell.id, cell.code)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
                >
                  {copiedId === cell.id ? (
                    <Check className="h-3 w-3 text-[#16A34A]" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedId === cell.id ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-[#0F172A] px-4 py-3 font-mono text-xs leading-relaxed text-[#E2E8F0]">
                <code>{cell.code}</code>
              </pre>
            </div>
          ))}
        </div>
      </section>

      {/* Excel Hand Verification */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-5 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Verify three numbers by hand in Excel (Step 6)
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            If a number does not match, do not force it to match — check your filter or rule order and note what you
            found in README.md.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
              <tr>
                <th className="px-5 py-3 w-12">Done</th>
                <th className="px-5 py-3">Check</th>
                <th className="px-5 py-3">How to verify</th>
                <th className="px-5 py-3">Formula / action</th>
                <th className="px-5 py-3 text-right">Expected value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {excelChecks.map((item) => (
                <tr key={item.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3.5 align-top">
                    <input
                      type="checkbox"
                      checked={Boolean(checked[item.id])}
                      onChange={() => toggleCheck(item.id)}
                      aria-label={`Mark ${item.check} verified`}
                      className="h-4 w-4 rounded border-[#CBD5E1] text-[#12365A] focus:ring-[#12365A]"
                    />
                  </td>
                  <td className="px-5 py-3.5 align-top font-medium text-[#0F172A] whitespace-nowrap">
                    {item.check}
                  </td>
                  <td className="px-5 py-3.5 align-top text-xs leading-relaxed text-[#475569]">
                    {item.how}
                  </td>
                  <td className="px-5 py-3.5 align-top">
                    <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0F172A] whitespace-nowrap">
                      {item.formula}
                    </code>
                  </td>
                  <td className="px-5 py-3.5 align-top text-right font-mono text-xs font-semibold text-[#12365A] tabular-nums whitespace-nowrap">
                    {item.expected}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* README Template Generator */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">README.md template (Section 7)</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {result && result.sourceKind === 'upload'
                ? `Auto-filled with your real computed numbers for ${result.country}.`
                : 'Bracketed placeholders remain untouched until you upload a real dataset.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyText('readme', readmeContent)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              {copiedId === 'readme' ? (
                <Check className="h-3.5 w-3.5 text-[#16A34A]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedId === 'readme' ? 'Copied' : 'Copy README'}
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile(readmeContent, 'README.md')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#12365A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0E2B48] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Download README.md
            </button>
          </div>
        </div>
        <div className="max-h-[360px] overflow-y-auto bg-[#0F172A] p-4">
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#E2E8F0]">
            {readmeContent}
          </pre>
        </div>
      </section>

      {/* Interview Prep Questions */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-5 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Interview preparation (Section 8)</h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Be ready to explain each rule and trade-off in your own words without looking at the code.
          </p>
        </div>
        <div className="divide-y divide-[#F1F5F9]">
          {INTERVIEW_QUESTIONS.map((item, idx) => {
            const isOpen = openQuestion === idx;
            return (
              <div key={item.question}>
                <button
                  type="button"
                  onClick={() => setOpenQuestion(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-sm font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <span>{item.question}</span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm leading-relaxed text-[#475569]">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
