"use client";

import React, { useRef, useState } from "react";
import { Download, FileSpreadsheet, Info, Upload } from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace-types";

interface Props {
  data: WorkspaceData;
  onImportCsv: (file: File) => Promise<void>;
  onGenerateReport: (period: "daily" | "weekly" | "monthly") => Promise<void>;
}

export function SalesAnalyticsView({ data, onImportCsv, onGenerateReport }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const { analytics, salesRecords, businessReports } = data;

  const maxUnits = Math.max(1, ...analytics.dailySeries.map((d) => d.units));

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      await onImportCsv(file);
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest Attribution Banner */}
      <div className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" />
          <div className="text-xs text-slate-300">
            <span className="font-semibold text-white">Strict Attribution & Sales Integrity:</span>{" "}
            {analytics.attributionNote}
          </div>
        </div>
      </div>

      {/* KDP Import Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-base font-semibold text-white">Amazon KDP Sales & Royalties Importer</h2>
            <p className="mt-1 text-xs text-slate-400">
              Upload official Amazon KDP CSV/TSV reports (Orders, KENP Read, Prior Months&apos; Royalties, or
              Amazon Attribution CSV). Duplicate rows are automatically skipped.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/sales/import"
              download="sample-amazon-kdp-template.csv"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" /> Sample CSV Format
            </a>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleFile}
              className="hidden"
            />
            <button
              disabled={importing}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              {importing ? "Importing..." : "Import KDP CSV / TSV"}
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Net Units Sold</p>
          <p className="mt-1 text-2xl font-bold text-white">
            {analytics.totalNetUnits}{" "}
            <span className="text-xs font-normal text-slate-500">/ {analytics.targetUnits30d}</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Royalties (INR Eq)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">
            ₹{analytics.totalRoyaltyInr.toFixed(2)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">KENP Pages Read</p>
          <p className="mt-1 text-2xl font-bold text-white">{analytics.totalKenpPages}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Meta Ads Spend</p>
          <p className="mt-1 text-2xl font-bold text-amber-300">₹{analytics.totalAdSpendInr.toFixed(2)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <p className="text-xs text-slate-400">Attributed ROAS</p>
          <p className="mt-1 text-2xl font-bold text-white">
            {analytics.attributedRoas !== null ? `${analytics.attributedRoas}x` : "N/A"}
          </p>
        </div>
      </div>

      {/* Daily Units Chart */}
      {analytics.dailySeries.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <h3 className="mb-4 text-sm font-semibold text-white">Daily Imported Net Units</h3>
          <div className="flex h-40 items-end gap-2 overflow-x-auto pb-2">
            {analytics.dailySeries.map((pt) => (
              <div key={pt.date} className="flex min-w-[44px] flex-1 flex-col items-center gap-1">
                <span className="text-[11px] font-bold text-amber-300">{pt.units}</span>
                <div
                  className="w-full max-w-[36px] rounded-t-md bg-amber-500/85"
                  style={{ height: `${Math.max(8, Math.round((pt.units / maxUnits) * 100))}%` }}
                />
                <span className="text-[10px] text-slate-500">{pt.date.slice(5)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Imported Rows Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="mb-3 flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">
            Imported Sales Ledger ({salesRecords.length} rows)
          </h3>
        </div>
        {salesRecords.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            No sales records imported yet. Use &ldquo;Import KDP CSV / TSV&rdquo; above when you export from
            Amazon KDP.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Marketplace</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Units</th>
                  <th className="py-2 pr-4">KENP</th>
                  <th className="py-2 pr-4">Royalty</th>
                  <th className="py-2">INR Equiv</th>
                </tr>
              </thead>
              <tbody>
                {salesRecords.slice(0, 25).map((r) => (
                  <tr key={r.id} className="border-b border-slate-800/60 text-slate-200">
                    <td className="py-2 pr-4">{r.saleDate}</td>
                    <td className="py-2 pr-4">{r.marketplace}</td>
                    <td className="py-2 pr-4">{r.orderType}</td>
                    <td className="py-2 pr-4 font-semibold">{r.unitsSold - r.unitsRefunded}</td>
                    <td className="py-2 pr-4">{r.kenpPagesRead}</td>
                    <td className="py-2 pr-4">
                      {r.royaltyAmount} {r.currency}
                    </td>
                    <td className="py-2 font-semibold text-emerald-300">₹{r.royaltyInrEquiv.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Business Reports */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">Executive Business Reports</h3>
          <div className="flex gap-2">
            {(["daily", "weekly", "monthly"] as const).map((period) => (
              <button
                key={period}
                disabled={generating}
                onClick={async () => {
                  setGenerating(true);
                  try {
                    await onGenerateReport(period);
                  } finally {
                    setGenerating(false);
                  }
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium capitalize text-slate-200 hover:bg-slate-700"
              >
                Generate {period}
              </button>
            ))}
          </div>
        </div>
        {businessReports.length === 0 ? (
          <p className="text-xs text-slate-400">No reports generated yet.</p>
        ) : (
          <div className="space-y-3">
            {businessReports.slice(0, 5).map((rep) => (
              <div key={rep.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-bold uppercase text-amber-300">{rep.periodType} report</span>
                  <span className="text-slate-500">
                    {rep.periodStart} to {rep.periodEnd}
                  </span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-300">
                  {rep.summaryMarkdown}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
