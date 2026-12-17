"use client";

import React from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  IndianRupee,
  Play,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace-types";

interface Props {
  data: WorkspaceData;
  runningWorkflow: boolean;
  onRunWorkflow: () => void;
  onNavigate: (tab: string) => void;
}

export function OverviewView({ data, runningWorkflow, onRunWorkflow, onNavigate }: Props) {
  const { activeProduct, analytics, approvalRequests, workflowRuns, contentItems, adCampaigns, agentLogs } =
    data;
  const pendingApprovals = approvalRequests.filter((a) => a.status === "pending");
  const latestRun = workflowRuns[0];
  const approvedPosts = contentItems.filter((c) => c.approvalStatus === "approved").length;
  const publishedPosts = contentItems.filter((c) => c.publishStatus === "published").length;
  const activeCampaigns = adCampaigns.filter((c) => c.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      {/* Product Hero Banner */}
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                <BookOpen className="h-3.5 w-3.5" />
                {activeProduct.productType.toUpperCase()} • {activeProduct.primaryMarket} +{" "}
                {activeProduct.expansionMarkets.length} Expansion Markets
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Spend Cap: ₹{data.autonomySettings.maxDailyAdBudgetInr}/day
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">{activeProduct.title}</h1>
            <p className="text-sm text-slate-400">
              By <span className="font-medium text-slate-200">{activeProduct.author}</span> • ASIN{" "}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-amber-300">
                {activeProduct.asinOrSku}
              </code>{" "}
              •{" "}
              <a
                href={activeProduct.salesUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sky-400 hover:underline"
              >
                Amazon Kindle Store <ExternalLink className="h-3 w-3" />
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {pendingApprovals.length > 0 && (
              <button
                onClick={() => onNavigate("approvals")}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/25"
              >
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                {pendingApprovals.length} Pending Approval{pendingApprovals.length > 1 ? "s" : ""}
              </button>
            )}
            <button
              onClick={onRunWorkflow}
              disabled={runningWorkflow}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 disabled:opacity-60"
            >
              <Play className="h-4 w-4 fill-current" />
              {runningWorkflow ? "Running 12-Step Cycle..." : "Run Autonomous Cycle"}
            </button>
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>30-DAY EBOOK GOAL</span>
            <Target className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">{analytics.totalNetUnits}</span>
            <span className="text-sm text-slate-400">/ {analytics.targetUnits30d} genuine sales</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-amber-500 transition-all"
              style={{ width: `${Math.max(2, analytics.goalProgressPct)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {analytics.totalNetUnits === 0
              ? "Import KDP CSV in Sales Analytics to track live units."
              : `${analytics.goalProgressPct}% of 30-day target achieved`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>KDP ROYALTIES (INR EQUIV)</span>
            <IndianRupee className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white">
            ₹{analytics.totalRoyaltyInr.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            KENP Pages Read: <span className="text-slate-200">{analytics.totalKenpPages.toLocaleString()}</span>
          </p>
          <button
            onClick={() => onNavigate("sales")}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:underline"
          >
            Import KDP CSV <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>META ADS & SPEND CONTROL</span>
            <TrendingUp className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white">
            ₹{analytics.totalAdSpendInr.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {activeCampaigns} Active • {adCampaigns.filter((c) => c.status === "PENDING_APPROVAL").length} Awaiting Approval
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {analytics.attributedRoas !== null
              ? `Verified Attributed ROAS: ${analytics.attributedRoas}x`
              : "ROAS: Requires attribution tags + spend"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>INSTAGRAM CONTENT PIPELINE</span>
            <Sparkles className="h-4 w-4 text-purple-400" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white">{contentItems.length}</div>
          <p className="mt-2 text-xs text-slate-400">
            {approvedPosts} Approved • {publishedPosts} Published via API
          </p>
          <button
            onClick={() => onNavigate("content")}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:underline"
          >
            Open Content Calendar <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* 12-Step Autonomous Workflow Pipeline */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">12-Step Autonomous Workflow Pipeline</h2>
            <p className="text-xs text-slate-400">
              {latestRun
                ? `Latest Run (${latestRun.triggerType}) • Status: ${latestRun.status.toUpperCase()} • ${latestRun.summary}`
                : "Click 'Run Autonomous Cycle' to execute all 12 steps (Research -> Strategy -> Content -> Creatives -> Approvals -> Reports)."}
            </p>
          </div>
          {latestRun && (
            <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
              Started {latestRun.startedAt.slice(0, 16).replace("T", " ")} UTC
            </span>
          )}
        </div>

        {latestRun ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {latestRun.stepsState.map((s) => {
              const badgeColor =
                s.status === "completed"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : s.status === "waiting_approval"
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : s.status === "failed"
                      ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                      : "border-slate-700 bg-slate-800/70 text-slate-300";
              return (
                <div key={s.step} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-400">STEP {s.step}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeColor}`}>
                      {s.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-white">{s.name}</p>
                  <p className="mt-1 text-xs text-slate-400">{s.summary}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-8 text-center">
            <p className="text-sm text-slate-300">
              No autonomous workflow run executed yet. Run the first cycle to populate Research, Strategy,
              Instagram Calendar, Ad Creatives, and a PAUSED Meta Ads campaign awaiting your approval.
            </p>
            <button
              onClick={onRunWorkflow}
              disabled={runningWorkflow}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-4 w-4 fill-current" />
              Start First Autonomous Cycle
            </button>
          </div>
        )}
      </div>

      {/* Live Agent Activity Feed */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-semibold text-white">Recent Agent Activity</h2>
          </div>
          <button
            onClick={() => onNavigate("integrations")}
            className="text-xs text-sky-400 hover:underline"
          >
            View All Logs & Schedules
          </button>
        </div>
        <div className="space-y-2">
          {agentLogs.slice(0, 8).map((log) => (
            <div
              key={log.id}
              className="flex flex-col justify-between gap-1 rounded-lg border border-slate-800/80 bg-slate-950/50 px-3.5 py-2.5 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2.5">
                {log.level === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : log.level === "warn" || log.level === "error" ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                ) : (
                  <Clock className="h-4 w-4 shrink-0 text-sky-400" />
                )}
                <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-200">
                  {log.agentName}
                </span>
                <span className="text-xs text-slate-300">{log.message}</span>
              </div>
              <span className="shrink-0 text-[11px] text-slate-500">
                {log.createdAt.slice(0, 19).replace("T", " ")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
