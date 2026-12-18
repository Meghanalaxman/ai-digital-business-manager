"use client";

import React, { useState } from "react";
import { Calendar, Edit3, ExternalLink, Film, Layers, Send } from "lucide-react";
import type { ContentItem } from "@/lib/types";
import type { WorkspaceData } from "@/lib/workspace-types";

interface Props {
  data: WorkspaceData;
  onUpdateContent: (id: string, patch: { caption?: string; hook?: string }) => Promise<void>;
  onPublishNow: (id: string) => Promise<void>;
}

export function ContentCalendarView({ data, onUpdateContent, onPublishNow }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCaption, setDraftCaption] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const startEdit = (item: ContentItem) => {
    setEditingId(item.id);
    setDraftCaption(item.caption);
  };

  const saveEdit = async (id: string) => {
    setBusyId(id);
    try {
      await onUpdateContent(id, { caption: draftCaption });
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (id: string) => {
    setBusyId(id);
    try {
      await onPublishNow(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Weekly Instagram Content Calendar</h2>
          <p className="text-xs text-slate-400">
            Grounded strictly in &ldquo;{data.activeProduct.title}&rdquo;. Includes Posts, Carousels, Reels
            scripts, Stories, and A/B test variants.
          </p>
        </div>
        <span className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-300">
          Max Auto-Publish Cap: {data.autonomySettings.maxDailyIgPosts}/day
        </span>
      </div>

      {data.contentItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
          No content items generated yet. Click &ldquo;Run Autonomous Cycle&rdquo; in Overview to create your
          weekly Instagram calendar.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {data.contentItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 px-2.5 py-0.5 text-xs font-semibold text-purple-300">
                      {item.format === "instagram_reel" ? (
                        <Film className="h-3 w-3" />
                      ) : (
                        <Layers className="h-3 w-3" />
                      )}
                      {item.format.replace("instagram_", "").toUpperCase()}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-bold text-amber-300">
                      Variant {item.variantLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        item.approvalStatus === "approved"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : item.approvalStatus === "rejected"
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {item.approvalStatus.replace("_", " ")}
                    </span>
                    <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-slate-300">
                      {item.publishStatus.replace("_", " ")}
                    </span>
                  </div>
                </div>

                <h3 className="text-base font-semibold text-white">{item.title}</h3>
                <p className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs font-medium text-amber-200">
                  Hook: {item.hook}
                </p>

                {editingId === item.id ? (
                  <div className="space-y-2">
                    <textarea
                      rows={5}
                      value={draftCaption}
                      onChange={(e) => setDraftCaption(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100"
                    />
                    <div className="flex gap-2">
                      <button
                        disabled={busyId === item.id}
                        onClick={() => saveEdit(item.id)}
                        className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
                      >
                        Save Caption
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="whitespace-pre-line text-xs leading-relaxed text-slate-300">
                    {item.caption}
                  </p>
                )}

                {Array.isArray(item.slides) && item.slides.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Slides ({item.slides.length})
                    </p>
                    {item.slides.map((s, idx) => (
                      <div key={s.slideNumber ?? idx} className="text-xs text-slate-300">
                        <span className="font-semibold text-amber-300">
                          #{s.slideNumber ?? idx + 1} {s.headline ?? ""}:
                        </span>{" "}
                        {s.body ?? ""}
                      </div>
                    ))}
                  </div>
                )}

                {item.reelScript && (
                  <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Reel Script ({item.reelScript.durationSec ?? 30}s)
                    </p>
                    {item.reelScript.hook0to3s && (
                      <p className="text-amber-300">0–3s Hook: {item.reelScript.hook0to3s}</p>
                    )}
                    {(Array.isArray(item.reelScript.bodyBeats) ? item.reelScript.bodyBeats : []).map(
                      (b, i) => (
                        <p key={i} className="text-slate-300">
                          • {b}
                        </p>
                      )
                    )}
                    {item.reelScript.ctaClosing && (
                      <p className="text-emerald-300">CTA: {item.reelScript.ctaClosing}</p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {(Array.isArray(item.hashtags) ? item.hashtags : []).map((tag, idx) => (
                    <span key={`${tag}-${idx}`} className="text-[11px] text-sky-400">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Calendar className="h-3.5 w-3.5" />
                  {item.scheduledFor ? item.scheduledFor.slice(0, 16).replace("T", " ") : "Unscheduled"}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {item.canvaEditUrl && (
                    <a
                      href={item.canvaEditUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300"
                    >
                      Canva <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <button
                    onClick={() => startEdit(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                  {item.approvalStatus === "approved" && item.publishStatus !== "published" && (
                    <button
                      disabled={busyId === item.id}
                      onClick={() => handlePublish(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <Send className="h-3 w-3" /> Publish via IG API
                    </button>
                  )}
                </div>
              </div>
              {item.publishError && (
                <p className="mt-2 rounded bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300">
                  {item.publishError}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
