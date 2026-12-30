import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  Play,
  XCircle,
} from 'lucide-react';
import { downloadPythonRepoZip, downloadTextFile } from '../lib/exports';
import { runUnitTests } from '../lib/pipeline';
import { REPO_FILES, SENIOR_REVIEW_NOTES } from '../lib/pythonFiles';
import type { UnitTestOutcome } from '../lib/types';

interface PythonRepoViewProps {
  customReadme?: string;
}

export const PythonRepoView: React.FC<PythonRepoViewProps> = ({ customReadme }) => {
  const [selectedPath, setSelectedPath] = useState<string>('src/quality.py');
  const [copied, setCopied] = useState(false);
  const [testResults, setTestResults] = useState<UnitTestOutcome[]>(() => runUnitTests());
  const [zipping, setZipping] = useState(false);

  const selectedFile = useMemo(
    () => REPO_FILES.find((f) => f.path === selectedPath) ?? REPO_FILES[0],
    [selectedPath]
  );

  const lines = useMemo(
    () => (selectedFile.content === '' ? [''] : selectedFile.content.replace(/\n$/, '').split('\n')),
    [selectedFile]
  );

  const allPassed = testResults.every((t) => t.passed);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadZip = async () => {
    setZipping(true);
    try {
      await downloadPythonRepoZip(REPO_FILES, customReadme);
    } finally {
      setZipping(false);
    }
  };

  const handleRunTests = () => {
    setTestResults(runUnitTests());
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Standalone Python Project
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#475569]">
            Exact folder structure and code from Section 5 of the project guide, saved in{' '}
            <span className="font-mono text-[13px]">retail-data-quality-snapshot/</span>. Download the ZIP to push
            straight to GitHub or run in Google Colab.
          </p>
        </div>

        <button
          type="button"
          disabled={zipping}
          onClick={handleDownloadZip}
          className="inline-flex items-center gap-2 rounded-lg bg-[#12365A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0E2B48] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <FolderArchive className="h-4 w-4" />
          {zipping ? 'Preparing ZIP...' : 'Download Repo (.zip)'}
        </button>
      </div>

      {/* File Browser + Code Viewer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E2E8F0] bg-white lg:col-span-4 xl:col-span-3 overflow-hidden">
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs font-semibold text-[#475569]">
            retail-data-quality-snapshot/
          </div>
          <nav className="divide-y divide-[#F1F5F9]" aria-label="Repository files">
            {REPO_FILES.map((file) => {
              const active = file.path === selectedFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => {
                    setSelectedPath(file.path);
                    setCopied(false);
                  }}
                  className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs transition-colors ${
                    active
                      ? 'bg-[#EEF3F8] font-semibold text-[#12365A]'
                      : 'text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <FileCode2
                    className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#12365A]' : 'text-[#64748B]'}`}
                  />
                  <span className="truncate font-mono">{file.path}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white lg:col-span-8 xl:col-span-9 overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-mono text-sm font-semibold text-[#0F172A]">
                {selectedFile.path}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">{selectedFile.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile(selectedFile.content, selectedFile.name)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Save File
              </button>
            </div>
          </div>

          <div className="overflow-x-auto bg-[#0F172A] text-[#E2E8F0] flex-1 max-h-[540px] overflow-y-auto">
            {selectedFile.content === '' ? (
              <div className="px-5 py-8 font-mono text-xs text-[#94A3B8]">
                (empty file — required Python package marker)
              </div>
            ) : (
              <pre className="p-4 text-[12.5px] leading-relaxed font-mono">
                <code>
                  {lines.map((line, i) => (
                    <div key={i} className="flex">
                      <span className="mr-4 inline-block w-7 shrink-0 select-none text-right text-[#64748B] tabular-nums">
                        {i + 1}
                      </span>
                      <span className="whitespace-pre">{line || ' '}</span>
                    </div>
                  ))}
                </code>
              </pre>
            )}
          </div>
        </div>
      </div>

      {/* In-browser Unit Test Suite Verification */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Unit tests (tests/test_pipeline.py)
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Executed in-browser against the exact TypeScript port of the pipeline. Run{' '}
              <span className="font-mono">pytest -q</span> in Colab or GitHub Actions to verify the Python files.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`font-mono text-xs font-semibold ${
                allPassed ? 'text-[#15803D]' : 'text-[#DC2626]'
              }`}
            >
              {testResults.filter((t) => t.passed).length} / {testResults.length} passed
            </span>
            <button
              type="button"
              onClick={handleRunTests}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              Re-run Tests
            </button>
          </div>
        </div>
        <div className="divide-y divide-[#F1F5F9]">
          {testResults.map((t) => (
            <div key={t.name} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                {t.passed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                )}
                <div>
                  <p className="font-mono text-xs font-semibold text-[#0F172A]">{t.name}</p>
                  <p className="mt-0.5 text-xs text-[#475569]">{t.description}</p>
                </div>
              </div>
              <span className="text-xs text-[#64748B] sm:text-right">{t.detail}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Senior Engineering Review Notes */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-5 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Guide code audit notes</h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Subtle edge cases noticed while reviewing Section 5. Files are kept verbatim per the guide; review these
            before expanding to arbitrary CSV inputs.
          </p>
        </div>
        <div className="divide-y divide-[#F1F5F9]">
          {SENIOR_REVIEW_NOTES.map((note) => (
            <div key={note.title} className="px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">{note.title}</h3>
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <span className="font-mono text-xs text-[#64748B]">{note.file}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#475569]">{note.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
