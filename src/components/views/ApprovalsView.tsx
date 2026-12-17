"use client";

import React, { useState } from "react";
import { AlertOctagon, Check, ShieldAlert, X } from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace-types";

interface Props {
  data: WorkspaceData;
  onDecide: (approvalId: string, decision: "approve" | "reject", note: string) => Promise<void>;
}

export function ApprovalsView({ data, onDecide }: Props) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const pending = data.approvalRequests.filter((a) => a.status === "pending");
  const history = data.approvalRequests.filter((a) => a.status !== "pending");

  const handleAction = async (id: string, decision: "approve" | "reject") => {
    setBusyId(id);
    try {
      await onDecide(id, decision, notes[id] || "");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h2 className="text-base font-semibold text-white">Controlled Autonomy & Spend Guardrails</h2>
            <p className="mt-1 text-xs text-slate-300">
              AI agents automatically prepare research, content drafts, creatives, and PAUSED Meta Ads
              campaigns. Nothing spends money (max cap ₹{data.autonomySettings.maxDailyAdBudgetInr}/day, ₹
              {data.autonomySettings.maxMonthlyAdBudgetInr}/month) or launches live ads without your explicit
              approval below.
            </p>
          </div>
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
          Pending Your Decision ({pending.length})
        </h3>
        {pending.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
            All caught up! Run the autonomous workflow to generate new drafts or campaign proposals.
          </div>
        ) : (
          <div className="space-y-4">
            {pending.map((item) => {
              const isHighSpend = item.riskLevel === "high_spend";
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-5 ${
                    isHighSpend
                      ? "border-amber-500/50 bg-slate-900"
                      : "border-slate-800 bg-slate-900/80"
                  }`}
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            isHighSpend
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-sky-500/20 text-sky-300"
                          }`}
                        >
                          {isHighSpend && <AlertOctagon className="h-3.5 w-3.5" />}
                          {item.entityType.replace("_", " ").toUpperCase()}
                        </span>
                        {item.financialImpactInr > 0 && (
                          <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-300">
                            Spend Impact: ₹{item.financialImpactInr}/day
                          </span>
                        )}
                        <span className="text-xs text-slate-500">
                          Created {item.createdAt.slice(0, 16).replace("T", " ")}
                        </span>
                      </div>
                      <h4 className="text-base font-semibold text-white">{item.title}</h4>
                      <p className="text-sm text-slate-300">{item.description}</p>
                    </div>

                    <div className="flex shrink-0 flex-col gap-2 sm:w-72">
                      <input
                        type="text"
                        placeholder="Optional approval/rejection note..."
                        value={notes[item.id] || ""}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder:text-slate-500"
                      />
                      <div className="flex gap-2">
                        <button
                          disabled={busyId === item.id}
                          onClick={() => handleAction(item.id, "approve")}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {isHighSpend ? "Approve & Launch" : "Approve"}
                        </button>
                        <button
                          disabled={busyId === item.id}
                          onClick={() => handleAction(item.id, "reject")}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {history.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Decision History ({history.length})
          </h3>
          <div className="space-y-2">
            {history.slice(0, 15).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{item.title}</span>
                  {item.decisionNote && <span className="ml-2 text-slate-400">— {item.decisionNote}</span>}
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    item.status === "executed" || item.status === "approved"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {item.status.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
