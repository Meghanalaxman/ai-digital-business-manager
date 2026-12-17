"use client";

import React from "react";
import { Clapperboard, ExternalLink, Image as ImageIcon } from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace-types";

export function CreativeStudioView({ data }: { data: WorkspaceData }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">Creative & Video Asset Studio</h2>
        <p className="text-xs text-slate-400">
          Multi-format advertising graphics (1:1 Feed, 4:5 Portrait, 9:16 Stories/Reels) and short-video
          storyboards stored in persistent cloud/object storage.
        </p>
      </div>

      {data.creativeAssets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
          No creatives generated yet. Run the autonomous cycle to produce A/B ad creative formats.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.creativeAssets.map((asset) => (
            <div
              key={asset.id}
              className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-slate-950">
                <img
                  src={asset.publicUrl}
                  alt={asset.promptUsed}
                  className="h-full w-full object-contain"
                />
                <span className="absolute left-3 top-3 rounded-full bg-slate-950/85 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                  {asset.aspectRatio} • Variant {asset.variantLabel}
                </span>
              </div>
              <div className="space-y-2 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
                    {asset.assetType === "video_storyboard" ? (
                      <Clapperboard className="h-3.5 w-3.5 text-purple-400" />
                    ) : (
                      <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
                    )}
                    {asset.assetType.replace("_", " ").toUpperCase()}
                  </span>
                  <span className="text-slate-500">
                    {asset.width}x{asset.height}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{asset.promptUsed}</p>
                <p className="text-[11px] text-slate-500">Provider: {asset.provider}</p>

                {asset.storyboard && (
                  <div className="mt-2 space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-xs">
                    <p className="font-semibold text-purple-300">Video Storyboard Scenes</p>
                    {asset.storyboard.map((sc) => (
                      <div key={sc.scene} className="border-b border-slate-800/60 pb-1 last:border-none">
                        <span className="font-semibold text-amber-300">
                          Scene {sc.scene} ({sc.timeRange}):
                        </span>{" "}
                        <span className="text-slate-300">{sc.voiceover}</span>
                      </div>
                    ))}
                  </div>
                )}

                <a
                  href={asset.publicUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:underline"
                >
                  Open Stored Asset <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
