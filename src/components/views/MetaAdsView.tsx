"use client";

import React, { useState } from "react";
import { PauseCircle, PlusCircle, ShieldCheck } from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace-types";

interface Props {
  data: WorkspaceData;
  onPauseCampaign: (id: string) => Promise<void>;
  onRequestBudgetIncrease: (id: string, newBudget: number) => Promise<void>;
  onNavigate: (tab: string) => void;
}

export function MetaAdsView({ data, onPauseCampaign, onRequestBudgetIncrease, onNavigate }: Props) {
  const [budgetInputs, setBudgetInputs] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Meta Ads Manager & Spend Guardrails</h2>
          <p className="text-xs text-slate-400">
            Campaigns are drafted in PAUSED/PENDING_APPROVAL state and never spend without explicit human
            approval.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
          <ShieldCheck className="h-4 w-4" />
          Max Daily Cap: ₹{data.autonomySettings.maxDailyAdBudgetInr} • Monthly Cap: ₹
          {data.autonomySettings.maxMonthlyAdBudgetInr}
        </div>
      </div>

      {data.adCampaigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
          No Meta Ads campaigns prepared yet. Run the autonomous cycle to generate a structured campaign
          targeting India builders & marketers.
        </div>
      ) : (
        <div className="space-y-5">
          {data.adCampaigns.map((c) => (
            <div key={c.id} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        c.status === "ACTIVE"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : c.status === "PENDING_APPROVAL"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-slate-700 text-slate-300"
                      }`}
                    >
                      {c.status}
                    </span>
                    <span className="text-xs text-slate-400">{c.objective}</span>
                    {c.metaCampaignId && (
                      <code className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-sky-300">
                        Meta ID: {c.metaCampaignId}
                      </code>
                    )}
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-white">{c.name}</h3>
                  <p className="text-xs text-slate-400">
                    Daily Budget: <span className="font-semibold text-white">₹{c.dailyBudgetInr}/day</span> •
                    Countries: {c.targeting.countries.join(", ")} • Ages {c.targeting.ageMin}–
                    {c.targeting.ageMax}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {c.status === "PENDING_APPROVAL" && (
                    <button
                      onClick={() => onNavigate("approvals")}
                      className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                    >
                      Review in Approvals Queue
                    </button>
                  )}
                  {c.status === "ACTIVE" && (
                    <button
                      disabled={busyId === c.id}
                      onClick={async () => {
                        setBusyId(c.id);
                        try {
                          await onPauseCampaign(c.id);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                    >
                      <PauseCircle className="h-3.5 w-3.5" /> Pause Campaign
                    </button>
                  )}
                </div>
              </div>

              {/* Insights Row */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 sm:grid-cols-4 lg:grid-cols-7">
                <div>
                  <p className="text-[11px] text-slate-500">Impressions</p>
                  <p className="text-sm font-bold text-white">{c.insights.impressions.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Reach</p>
                  <p className="text-sm font-bold text-white">{c.insights.reach.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Clicks</p>
                  <p className="text-sm font-bold text-white">{c.insights.clicks.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">CTR</p>
                  <p className="text-sm font-bold text-white">{c.insights.ctr.toFixed(2)}%</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">CPC</p>
                  <p className="text-sm font-bold text-white">₹{c.insights.cpcInr.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">CPM</p>
                  <p className="text-sm font-bold text-white">₹{c.insights.cpmInr.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Spend</p>
                  <p className="text-sm font-bold text-amber-300">₹{c.insights.spendInr.toFixed(2)}</p>
                </div>
              </div>

              {/* Ad Sets & Ads */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3.5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Ad Sets ({c.adSets.length})
                  </p>
                  <div className="space-y-2">
                    {c.adSets.map((as, idx) => (
                      <div key={idx} className="rounded-lg bg-slate-900 p-2.5 text-xs">
                        <p className="font-semibold text-white">{as.name}</p>
                        <p className="text-slate-400">
                          ₹{as.dailyBudgetInr}/day • {as.optimizationGoal} • {as.audienceLabel}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3.5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Ad Copy Variations ({c.ads.length})
                  </p>
                  <div className="space-y-2">
                    {c.ads.map((ad, idx) => (
                      <div key={idx} className="rounded-lg bg-slate-900 p-2.5 text-xs">
                        <p className="font-semibold text-amber-300">
                          Variant {ad.variant}: {ad.headline}
                        </p>
                        <p className="mt-1 text-slate-300">{ad.primaryText}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Budget Change Request (Approval Gated) */}
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                <span className="text-xs text-slate-400">Propose Budget Change (Approval Required):</span>
                <input
                  type="number"
                  placeholder="New ₹/day"
                  value={budgetInputs[c.id] || ""}
                  onChange={(e) => setBudgetInputs((p) => ({ ...p, [c.id]: e.target.value }))}
                  className="w-28 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                />
                <button
                  disabled={!budgetInputs[c.id] || busyId === c.id}
                  onClick={async () => {
                    const val = Number(budgetInputs[c.id]);
                    if (!val) return;
                    setBusyId(c.id);
                    try {
                      await onRequestBudgetIncrease(c.id, val);
                      setBudgetInputs((p) => ({ ...p, [c.id]: "" }));
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Queue Budget Approval
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
