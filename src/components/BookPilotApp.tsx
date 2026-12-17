"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Calendar,
  Clapperboard,
  LayoutDashboard,
  Lightbulb,
  Megaphone,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
} from "lucide-react";
import type { WorkspaceData } from "@/lib/workspace-types";
import { OverviewView } from "./views/OverviewView";
import { ApprovalsView } from "./views/ApprovalsView";
import { ContentCalendarView } from "./views/ContentCalendarView";
import { CreativeStudioView } from "./views/CreativeStudioView";
import { MetaAdsView } from "./views/MetaAdsView";
import { SalesAnalyticsView } from "./views/SalesAnalyticsView";
import { ResearchAndOptView } from "./views/ResearchAndOptView";
import { ProductsAndSettingsView } from "./views/ProductsAndSettingsView";

export function BookPilotApp({ initialData }: { initialData: WorkspaceData }) {
  const [data, setData] = useState<WorkspaceData>(initialData);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [selectedProductId, setSelectedProductId] = useState<string>(initialData.activeProduct.id);
  const [runningWorkflow, setRunningWorkflow] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const showToast = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const refreshWorkspace = useCallback(
    async (pid = selectedProductId) => {
      const res = await fetch(`/api/workspace?productId=${encodeURIComponent(pid)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const next = (await res.json()) as WorkspaceData;
        setData(next);
      }
    },
    [selectedProductId]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab) setActiveTab(tab);
  }, []);

  const pendingCount = data.approvalRequests.filter((a) => a.status === "pending").length;

  const navItems = [
    { id: "overview", label: "Command Center", icon: LayoutDashboard },
    { id: "approvals", label: "Approvals Queue", icon: ShieldCheck, badge: pendingCount },
    { id: "content", label: "Content & Calendar", icon: Calendar },
    { id: "creatives", label: "Creative Studio", icon: Clapperboard },
    { id: "ads", label: "Meta Ads Manager", icon: Megaphone },
    { id: "sales", label: "Sales & KDP Analytics", icon: BarChart3 },
    { id: "research", label: "Research & Optimize", icon: Lightbulb },
    { id: "products", label: "Products & Brand", icon: Package },
    { id: "integrations", label: "Integrations & Policy", icon: Settings },
  ];

  const handleRunWorkflow = async () => {
    setRunningWorkflow(true);
    try {
      const res = await fetch("/api/workflow/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: data.activeProduct.id }),
      });
      const json = (await res.json()) as { error?: string; run?: { summary?: string } };
      if (!res.ok) throw new Error(json.error || "Workflow failed");
      await refreshWorkspace(data.activeProduct.id);
      showToast("ok", json.run?.summary || "12-step autonomous workflow completed.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Workflow error");
    } finally {
      setRunningWorkflow(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-slate-800 bg-slate-950/95 p-4 lg:w-68 lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-2.5 px-2 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">BookPilot AI</p>
            <p className="text-[11px] text-slate-400">Autonomous Publishing OS</p>
          </div>
        </div>

        {/* Product Switcher */}
        <div className="mb-4 px-1">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Active Product
          </label>
          <select
            value={selectedProductId}
            onChange={async (e) => {
              const pid = e.target.value;
              setSelectedProductId(pid);
              await refreshWorkspace(pid);
            }}
            className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-white"
          >
            {data.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.productType})
              </option>
            ))}
          </select>
        </div>

        <nav className="flex flex-wrap gap-1 lg:flex-col">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium transition ${
                  active
                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-200 border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Top Utility Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h2>
              <p className="text-xs text-slate-400">
                {data.activeProduct.title} • {data.activeProduct.author}
              </p>
            </div>
            <button
              onClick={() => refreshWorkspace(data.activeProduct.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {toast && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                toast.type === "ok"
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                  : "border-rose-500/40 bg-rose-500/15 text-rose-200"
              }`}
            >
              {toast.text}
            </div>
          )}

          {activeTab === "overview" && (
            <OverviewView
              data={data}
              runningWorkflow={runningWorkflow}
              onRunWorkflow={handleRunWorkflow}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === "approvals" && (
            <ApprovalsView
              data={data}
              onDecide={async (id, decision, note) => {
                const res = await fetch(`/api/approvals/${id}/decide`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ decision, decisionNote: note }),
                });
                const json = (await res.json()) as { error?: string; executionSummary?: string };
                if (!res.ok) {
                  showToast("err", json.error || "Approval failed");
                  return;
                }
                await refreshWorkspace(data.activeProduct.id);
                showToast("ok", json.executionSummary || "Decision saved.");
              }}
            />
          )}

          {activeTab === "content" && (
            <ContentCalendarView
              data={data}
              onUpdateContent={async (id, patch) => {
                const res = await fetch(`/api/content/${id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(patch),
                });
                if (!res.ok) {
                  showToast("err", "Failed to save caption.");
                  return;
                }
                await refreshWorkspace(data.activeProduct.id);
                showToast("ok", "Updated content caption.");
              }}
              onPublishNow={async (id) => {
                const res = await fetch(`/api/content/${id}`, { method: "POST" });
                const json = (await res.json()) as {
                  published?: number;
                  errors?: string[];
                  error?: string;
                };
                await refreshWorkspace(data.activeProduct.id);
                if (!res.ok || (json.errors && json.errors.length > 0)) {
                  showToast("err", json.error || json.errors?.[0] || "Publish error");
                } else {
                  showToast("ok", "Published post via official Instagram Graph API.");
                }
              }}
            />
          )}

          {activeTab === "creatives" && <CreativeStudioView data={data} />}

          {activeTab === "ads" && (
            <MetaAdsView
              data={data}
              onNavigate={setActiveTab}
              onPauseCampaign={async (id) => {
                const res = await fetch(`/api/campaigns/${id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "pause" }),
                });
                if (!res.ok) {
                  showToast("err", "Failed to pause campaign");
                  return;
                }
                await refreshWorkspace(data.activeProduct.id);
                showToast("ok", "Campaign paused.");
              }}
              onRequestBudgetIncrease={async (id, newDailyBudgetInr) => {
                const res = await fetch(`/api/campaigns/${id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "request_budget_increase", newDailyBudgetInr }),
                });
                if (!res.ok) {
                  showToast("err", "Failed to queue budget request");
                  return;
                }
                await refreshWorkspace(data.activeProduct.id);
                showToast("ok", "Budget change queued in Approvals Queue.");
              }}
            />
          )}

          {activeTab === "sales" && (
            <SalesAnalyticsView
              data={data}
              onImportCsv={async (file) => {
                const form = new FormData();
                form.append("file", file);
                form.append("productId", data.activeProduct.id);
                const res = await fetch("/api/sales/import", { method: "POST", body: form });
                const json = (await res.json()) as {
                  error?: string;
                  result?: { rowsImported: number; totalUnitsAdded: number; rowsSkippedDuplicate: number };
                };
                if (!res.ok) {
                  showToast("err", json.error || "CSV import failed");
                  return;
                }
                await refreshWorkspace(data.activeProduct.id);
                showToast(
                  "ok",
                  `Imported ${json.result?.rowsImported ?? 0} KDP row(s), ${json.result?.totalUnitsAdded ?? 0} net units (${json.result?.rowsSkippedDuplicate ?? 0} duplicates skipped).`
                );
              }}
              onGenerateReport={async (periodType) => {
                const res = await fetch("/api/reports", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ productId: data.activeProduct.id, periodType }),
                });
                if (!res.ok) {
                  showToast("err", "Report generation failed");
                  return;
                }
                await refreshWorkspace(data.activeProduct.id);
                showToast("ok", `Generated ${periodType} business report.`);
              }}
            />
          )}

          {activeTab === "research" && (
            <ResearchAndOptView
              data={data}
              onUpdateOptimization={async (id, status) => {
                await fetch(`/api/optimizations/${id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ status }),
                });
                await refreshWorkspace(data.activeProduct.id);
                showToast("ok", `Recommendation marked ${status}.`);
              }}
            />
          )}

          {(activeTab === "products" || activeTab === "integrations") && (
            <ProductsAndSettingsView
              data={data}
              mode={activeTab === "products" ? "products" : "integrations"}
              onCreateProduct={async (payload) => {
                const res = await fetch("/api/products", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(payload),
                });
                const json = (await res.json()) as { error?: string; product?: { id: string } };
                if (!res.ok) {
                  showToast("err", json.error || "Failed to add product");
                  return;
                }
                if (json.product?.id) {
                  setSelectedProductId(json.product.id);
                  await refreshWorkspace(json.product.id);
                }
                showToast("ok", "Product added to workspace.");
              }}
              onSaveAutonomy={async (payload) => {
                const res = await fetch("/api/autonomy", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(payload),
                });
                if (!res.ok) {
                  showToast("err", "Failed to save policy");
                  return;
                }
                await refreshWorkspace(data.activeProduct.id);
                showToast("ok", "Saved autonomy policy & spend caps.");
              }}
              onSaveIntegration={async (payload) => {
                const res = await fetch("/api/integrations", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(payload),
                });
                if (!res.ok) {
                  showToast("err", "Failed to save integration");
                  return;
                }
                await refreshWorkspace(data.activeProduct.id);
                showToast("ok", `Saved ${payload.provider} credentials securely.`);
              }}
              onDisconnectIntegration={async (provider) => {
                await fetch(`/api/integrations?provider=${encodeURIComponent(provider)}`, {
                  method: "DELETE",
                });
                await refreshWorkspace(data.activeProduct.id);
                showToast("ok", `Disconnected ${provider}.`);
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}
