"use client";

import React from "react";
import { Compass, Lightbulb, Sparkles, Tag } from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace-types";

interface Props {
  data: WorkspaceData;
  onUpdateOptimization: (id: string, status: "applied" | "dismissed") => Promise<void>;
}

export function ResearchAndOptView({ data, onUpdateOptimization }: Props) {
  const latestResearch = data.researchReports[0];
  const latestStrategy = data.marketingStrategies[0];

  return (
    <div className="space-y-6">
      {/* Optimization Agent */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">
            Optimization Agent Recommendations ({data.optimizations.length})
          </h2>
        </div>

        {data.optimizations.length === 0 ? (
          <p className="text-xs text-slate-400">
            Run the autonomous workflow to receive data-backed optimization recommendations.
          </p>
        ) : (
          <div className="space-y-3">
            {data.optimizations.map((rec) => (
              <div key={rec.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 font-bold uppercase text-amber-300">
                        {rec.priority} • {rec.category}
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">{rec.status}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-white">{rec.title}</h3>
                    <p className="text-xs text-slate-400">Diagnosis: {rec.diagnosis}</p>
                    <p className="text-xs text-slate-200">Action: {rec.recommendedAction}</p>
                    <p className="text-xs text-emerald-300">Expected Impact: {rec.expectedImpact}</p>
                  </div>
                  {rec.status === "open" && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => onUpdateOptimization(rec.id, "applied")}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                      >
                        Mark Applied
                      </button>
                      <button
                        onClick={() => onUpdateOptimization(rec.id, "dismissed")}
                        className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Latest Strategy */}
      {latestStrategy && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-sky-400" />
            <h2 className="text-base font-semibold text-white">Active Marketing Strategy</h2>
          </div>
          <p className="text-sm font-medium text-amber-300">{latestStrategy.weeklyCalendarTheme}</p>
          <p className="text-xs text-slate-300">{latestStrategy.positioning}</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(Array.isArray(latestStrategy.messagingPillars) ? latestStrategy.messagingPillars : []).map((p, i) => (
              <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
                <p className="font-semibold text-white">{p.pillar}</p>
                <p className="mt-1 text-slate-300">{p.angle}</p>
                <p className="mt-1 text-slate-500">Proof: {p.proofPoint}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Latest Research Report */}
      {latestResearch && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-400" />
              <h2 className="text-base font-semibold text-white">
                Daily Research Report ({latestResearch.reportDate})
              </h2>
            </div>
            <span className="text-xs text-slate-500">Model: {latestResearch.modelUsed}</span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Market Trends</h3>
              {(Array.isArray(latestResearch.trends) ? latestResearch.trends : []).map((t, i) => (
                <div key={i} className="border-b border-slate-800/60 pb-2 text-xs last:border-none">
                  <p className="font-semibold text-white">{t.topic}</p>
                  <p className="text-slate-400">{t.signal}</p>
                  <p className="text-amber-300">Angle: {t.angle}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Audience Pain Points
              </h3>
              {(Array.isArray(latestResearch.painPoints) ? latestResearch.painPoints : []).map((p, i) => (
                <div key={i} className="border-b border-slate-800/60 pb-2 text-xs last:border-none">
                  <p className="font-semibold text-white">{p.segment}</p>
                  <p className="text-slate-400">{p.pain}</p>
                  <p className="text-sky-300">Hook: &ldquo;{p.hookIdea}&rdquo;</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
            <Tag className="h-3.5 w-3.5 text-sky-400" />
            {(Array.isArray(latestResearch.keywordsHashtags?.hashtags)
              ? latestResearch.keywordsHashtags.hashtags
              : []
            ).map((h, idx) => (
              <span key={`${h}-${idx}`} className="rounded bg-slate-800 px-2 py-0.5 text-sky-300">
                {h}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
