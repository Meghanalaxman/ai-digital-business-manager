"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, KeyRound, Plus, Settings, Unplug } from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace-types";

interface Props {
  data: WorkspaceData;
  mode: "products" | "integrations";
  onCreateProduct: (payload: Record<string, unknown>) => Promise<void>;
  onSaveAutonomy: (payload: Record<string, unknown>) => Promise<void>;
  onSaveIntegration: (payload: {
    provider: string;
    accountName: string;
    credentials: Record<string, string>;
  }) => Promise<void>;
  onDisconnectIntegration: (provider: string) => Promise<void>;
}

export function ProductsAndSettingsView({
  data,
  mode,
  onCreateProduct,
  onSaveAutonomy,
  onSaveIntegration,
  onDisconnectIntegration,
}: Props) {
  const [newProd, setNewProd] = useState({
    title: "",
    author: data.activeProduct.author,
    productType: "course",
    salesChannel: "gumroad",
    salesUrl: "",
    priceAmount: "999",
    targetUnits30d: "50",
    corePromise: "",
  });

  const [autonomy, setAutonomy] = useState(data.autonomySettings);
  const [geminiKey, setGeminiKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [tgToken, setTgToken] = useState("");
  const [tgChat, setTgChat] = useState("");
  const [saving, setSaving] = useState(false);

  if (mode === "products") {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <h2 className="text-base font-semibold text-white">Digital Product Catalog</h2>
          <p className="mt-1 text-xs text-slate-400">
            Supports ebooks, courses, templates, and digital downloads without code changes.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.products.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 font-bold uppercase text-amber-300">
                    {p.productType}
                  </span>
                  <span className="text-slate-400">Target: {p.targetUnits30d} units / 30d</span>
                </div>
                <h3 className="mt-2 text-sm font-bold text-white">{p.title}</h3>
                <p className="text-slate-400">
                  {p.author} • {p.priceCurrency} {p.priceAmount} • {p.primaryMarket}
                </p>
                <p className="mt-2 text-slate-300">{p.bookKnowledge.corePromise}</p>
                <a
                  href={p.salesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-sky-400 hover:underline"
                >
                  {p.salesUrl}
                </a>
              </div>
            ))}
          </div>
        </div>

        {/* Add Product Form */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            try {
              await onCreateProduct({
                ...newProd,
                priceAmount: Number(newProd.priceAmount) || 0,
                targetUnits30d: Number(newProd.targetUnits30d) || 50,
              });
              setNewProd({ ...newProd, title: "", salesUrl: "", corePromise: "" });
            } finally {
              setSaving(false);
            }
          }}
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">Add Ebook, Course, Template, or Digital Download</h3>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              required
              placeholder="Product Title"
              value={newProd.title}
              onChange={(e) => setNewProd({ ...newProd, title: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <select
              value={newProd.productType}
              onChange={(e) => setNewProd({ ...newProd, productType: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="ebook">eBook</option>
              <option value="course">Online Course</option>
              <option value="template">Notion / AI Template</option>
              <option value="digital_download">Digital Download</option>
            </select>
            <select
              value={newProd.salesChannel}
              onChange={(e) => setNewProd({ ...newProd, salesChannel: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="amazon_kdp">Amazon KDP</option>
              <option value="gumroad">Gumroad</option>
              <option value="shopify">Shopify</option>
              <option value="stripe">Stripe Checkout</option>
            </select>
            <input
              required
              type="url"
              placeholder="https://... Product URL"
              value={newProd.salesUrl}
              onChange={(e) => setNewProd({ ...newProd, salesUrl: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              placeholder="Price (INR)"
              value={newProd.priceAmount}
              onChange={(e) => setNewProd({ ...newProd, priceAmount: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              placeholder="30-day Unit Goal"
              value={newProd.targetUnits30d}
              onChange={(e) => setNewProd({ ...newProd, targetUnits30d: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <input
            placeholder="Core promise & verified facts for AI grounding..."
            value={newProd.corePromise}
            onChange={(e) => setNewProd({ ...newProd, corePromise: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <button
            disabled={saving}
            type="submit"
            className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            {saving ? "Adding..." : "Add Product to Workspace"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Official OAuth & API Integrations */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">Official API & OAuth Integrations</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Meta OAuth Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Meta (Instagram + Meta Ads OAuth)</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  data.connections.find((c) => c.provider === "meta_instagram")?.status === "connected"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {data.connections.find((c) => c.provider === "meta_instagram")?.status ?? "disconnected"}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Official Meta OAuth 2.0 for Instagram Professional Graph API publishing, Insights, and Meta
              Marketing API.
            </p>
            <div className="flex gap-2 pt-1">
              <a
                href="/api/oauth/meta/start"
                className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
              >
                Connect Meta OAuth
              </a>
              <button
                onClick={() => onDisconnectIntegration("meta_instagram")}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300"
              >
                <Unplug className="h-3 w-3" /> Disconnect
              </button>
            </div>
          </div>

          {/* Canva OAuth Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Canva Connect API (OAuth PKCE)</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  data.connections.find((c) => c.provider === "canva")?.status === "connected"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {data.connections.find((c) => c.provider === "canva")?.status ?? "disconnected"}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Automatically creates editable Canva carousel/post templates for generated content drafts.
            </p>
            <div className="flex gap-2 pt-1">
              <a
                href="/api/oauth/canva/start"
                className="rounded-lg bg-purple-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-400"
              >
                Connect Canva OAuth
              </a>
              <button
                onClick={() => onDisconnectIntegration("canva")}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300"
              >
                <Unplug className="h-3 w-3" /> Disconnect
              </button>
            </div>
          </div>

          {/* Gemini Key Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Google Gemini API (Text + Imagen)</span>
              <span className="text-xs text-emerald-300">
                {data.connections.find((c) => c.provider === "gemini")?.status}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                placeholder="Paste GEMINI_API_KEY..."
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <button
                onClick={async () => {
                  if (!geminiKey) return;
                  await onSaveIntegration({
                    provider: "gemini",
                    accountName: "Google Gemini API",
                    credentials: { apiKey: geminiKey },
                  });
                  setGeminiKey("");
                }}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
              >
                Save Key
              </button>
            </div>
          </div>

          {/* OpenAI Key Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">OpenAI API (GPT + Images)</span>
              <span className="text-xs text-emerald-300">
                {data.connections.find((c) => c.provider === "openai")?.status}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                placeholder="Paste OPENAI_API_KEY..."
                value={openaiKey}
                onChange={(e) => setOpenaiKey(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <button
                onClick={async () => {
                  if (!openaiKey) return;
                  await onSaveIntegration({
                    provider: "openai",
                    accountName: "OpenAI API",
                    credentials: { apiKey: openaiKey },
                  });
                  setOpenaiKey("");
                }}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
              >
                Save Key
              </button>
            </div>
          </div>

          {/* Telegram Notifications */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2 md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Telegram Approval & Daily Report Alerts</span>
              <span className="text-xs text-slate-400">
                {data.connections.find((c) => c.provider === "telegram")?.status}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="password"
                placeholder="Telegram Bot Token"
                value={tgToken}
                onChange={(e) => setTgToken(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <input
                placeholder="Telegram Chat ID"
                value={tgChat}
                onChange={(e) => setTgChat(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <button
                onClick={async () => {
                  if (!tgToken || !tgChat) return;
                  await onSaveIntegration({
                    provider: "telegram",
                    accountName: `Chat ${tgChat}`,
                    credentials: { botToken: tgToken, chatId: tgChat },
                  });
                  setTgToken("");
                  setTgChat("");
                }}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
              >
                Connect Telegram Alerts
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Autonomy & Budget Guardrails */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">Autonomy Policy & Spend Caps</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">Max Daily Ad Budget (INR)</span>
            <input
              type="number"
              value={autonomy.maxDailyAdBudgetInr}
              onChange={(e) =>
                setAutonomy({ ...autonomy, maxDailyAdBudgetInr: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">Max Monthly Ad Budget (INR)</span>
            <input
              type="number"
              value={autonomy.maxMonthlyAdBudgetInr}
              onChange={(e) =>
                setAutonomy({ ...autonomy, maxMonthlyAdBudgetInr: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">Max Daily IG Posts</span>
            <input
              type="number"
              value={autonomy.maxDailyIgPosts}
              onChange={(e) => setAutonomy({ ...autonomy, maxDailyIgPosts: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              ["autoResearch", "Auto-run daily market research"],
              ["autoGenerateContent", "Auto-generate weekly Instagram drafts"],
              ["autoGenerateCreatives", "Auto-generate ad creatives & storyboards"],
              ["autoPrepareCampaigns", "Auto-prepare Meta Ads in PAUSED state"],
              ["autoPublishApprovedPosts", "Auto-publish APPROVED posts on schedule"],
              ["requireApprovalForAdLaunch", "Require explicit approval before Meta Ad launch"],
              ["requireApprovalForBudgetIncrease", "Require approval before budget increases"],
              ["requireApprovalForContentPublish", "Require approval for new content drafts"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-200"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={autonomy[key]}
                onChange={(e) => setAutonomy({ ...autonomy, [key]: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
          ))}
        </div>

        <button
          onClick={() => onSaveAutonomy({ ...autonomy, productId: data.activeProduct.id })}
          className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
        >
          Save Autonomy & Budget Policy
        </button>
      </div>

      {/* Scheduled Background Jobs */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-sky-400" />
          <h2 className="text-base font-semibold text-white">Continuous Background Cron Schedules</h2>
        </div>
        <div className="space-y-2">
          {data.scheduledJobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="font-semibold text-white">{job.job_name}</span>
                <code className="rounded bg-slate-800 px-2 py-0.5 text-amber-300">{job.cron_expression}</code>
              </div>
              <span className="text-slate-400">
                {job.last_run_at ? `Last ran ${job.last_run_at.slice(0, 16)}` : "Ready for worker / cron tick"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
