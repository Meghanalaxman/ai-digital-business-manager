import { newId, sha256 } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import {
  listAdCampaigns,
  listContentItems,
  listSalesRecords,
  logAgentEvent,
} from "@/lib/db/repositories";
import type { BusinessReport, Product } from "@/lib/types";

const FX_TO_INR: Record<string, number> = {
  INR: 1,
  USD: 85,
  GBP: 108,
  EUR: 92,
  CAD: 61,
  AUD: 55,
  SGD: 63,
  AED: 23.1,
};

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseNumber(val: string | undefined): number {
  if (!val) return 0;
  const cleaned = val.replace(/[^0-9.-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizeDate(raw: string | undefined): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export interface KdpImportResult {
  batchId: string;
  rowsImported: number;
  rowsSkippedDuplicate: number;
  totalUnitsAdded: number;
  totalRoyaltyInrAdded: number;
  dateRangeStart: string | null;
  dateRangeEnd: string | null;
}

/**
 * Parses official Amazon KDP Orders / Royalties / KENP / Attribution CSV or TSV files.
 */
export async function importKdpSalesReport(params: {
  productId: string;
  filename: string;
  content: string;
  source?: "amazon_kdp_csv" | "amazon_attribution_csv" | "manual_csv";
}): Promise<KdpImportResult> {
  const lines = params.content
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    throw new Error("CSV/TSV report must include a header row and at least one data row.");
  }

  // Amazon KDP sometimes exports a title banner row before the actual column headers
  let headerIdx = 0;
  for (let i = 0; i < Math.min(5, lines.length); i += 1) {
    const low = lines[i].toLowerCase();
    if (
      low.includes("date") ||
      low.includes("royalty") ||
      low.includes("units") ||
      low.includes("marketplace") ||
      low.includes("title")
    ) {
      headerIdx = i;
      break;
    }
  }

  const headerLine = lines[headerIdx];
  const delimiter = headerLine.includes("\t") ? "\t" : ",";
  const headers = parseCsvLine(headerLine, delimiter).map(normalizeHeader);

  const findCol = (candidates: string[], exclude: string[] = []): number => {
    for (const c of candidates) {
      const exactIdx = headers.findIndex((h) => h === c);
      if (exactIdx !== -1) return exactIdx;
    }
    return headers.findIndex(
      (h) => !exclude.some((ex) => h.includes(ex)) && candidates.some((c) => h.includes(c))
    );
  };

  const dateCol = findCol(["royaltydate", "orderdate", "date"]);
  const marketCol = findCol(["marketplace", "store", "country"]);
  const typeCol = findCol(["transactiontype", "ordertype", "type"]);
  const unitsSoldCol = findCol(["netunitssold", "unitssold", "unitsordered", "orders", "quantity"]);
  const unitsRefCol = findCol(["unitsrefunded", "refunded"]);
  const kenpCol = findCol(["kenppagesread", "kenpread", "pagesread"]);
  const royaltyCol = findCol(["royalty", "netroyalty", "estimatedearnings", "revenue"], ["date"]);
  const currencyCol = findCol(["currency"]);
  const attrCol = findCol(["attributiontag", "campaign", "utm", "tag"]);

  if (unitsSoldCol === -1 && royaltyCol === -1 && kenpCol === -1) {
    throw new Error(
      "Could not detect Amazon KDP sales columns (expected Units Sold, Royalty, or KENP Pages Read)."
    );
  }

  const db = await getDb();
  const batchId = newId("kdp");
  const now = new Date().toISOString();

  let rowsImported = 0;
  let rowsSkippedDuplicate = 0;
  let totalUnitsAdded = 0;
  let totalRoyaltyInrAdded = 0;
  let minDate: string | null = null;
  let maxDate: string | null = null;

  for (let i = headerIdx + 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i], delimiter);
    if (cols.every((c) => c === "")) continue;

    const saleDate = normalizeDate(dateCol >= 0 ? cols[dateCol] : undefined);
    const marketplace = (marketCol >= 0 ? cols[marketCol] : "") || "Amazon.in";
    const orderType = (typeCol >= 0 ? cols[typeCol] : "") || "Kindle eBook";
    const unitsSold = Math.max(0, Math.round(parseNumber(unitsSoldCol >= 0 ? cols[unitsSoldCol] : "0")));
    const unitsRefunded = Math.max(0, Math.round(parseNumber(unitsRefCol >= 0 ? cols[unitsRefCol] : "0")));
    const kenpPagesRead = Math.max(0, Math.round(parseNumber(kenpCol >= 0 ? cols[kenpCol] : "0")));
    const royaltyAmount = parseNumber(royaltyCol >= 0 ? cols[royaltyCol] : "0");
    const currency = ((currencyCol >= 0 ? cols[currencyCol] : "") || (marketplace.toLowerCase().includes(".in") ? "INR" : "USD")).toUpperCase();
    const fx = FX_TO_INR[currency] ?? 1;
    const royaltyInrEquiv = Number((royaltyAmount * fx).toFixed(2));
    const attributionTag = attrCol >= 0 && cols[attrCol] ? cols[attrCol] : null;

    const rawObj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rawObj[h || `col_${idx}`] = cols[idx] ?? "";
    });

    const rowHash = sha256(
      `${params.productId}|${saleDate}|${marketplace}|${orderType}|${unitsSold}|${unitsRefunded}|${kenpPagesRead}|${royaltyAmount}|${currency}|${attributionTag ?? ""}|${i}`
    );

    const existing = await db.get<{ id: string }>("SELECT id FROM sales_records WHERE row_hash = ?", [rowHash]);
    if (existing) {
      rowsSkippedDuplicate += 1;
      continue;
    }

    await db.execute(
      `INSERT INTO sales_records (
        id, product_id, import_batch_id, sale_date, marketplace, order_type,
        units_sold, units_refunded, kenp_pages_read, royalty_amount, currency,
        royalty_inr_equiv, attribution_tag, raw_row_json, row_hash, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId("sal"),
        params.productId,
        batchId,
        saleDate,
        marketplace,
        orderType,
        unitsSold,
        unitsRefunded,
        kenpPagesRead,
        royaltyAmount,
        currency,
        royaltyInrEquiv,
        attributionTag,
        JSON.stringify(rawObj),
        rowHash,
        now,
      ]
    );

    rowsImported += 1;
    totalUnitsAdded += Math.max(0, unitsSold - unitsRefunded);
    totalRoyaltyInrAdded += royaltyInrEquiv;
    if (!minDate || saleDate < minDate) minDate = saleDate;
    if (!maxDate || saleDate > maxDate) maxDate = saleDate;
  }

  await db.execute(
    `INSERT INTO sales_import_batches
     (id, product_id, source, filename, rows_imported, rows_skipped_duplicate, date_range_start, date_range_end, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      batchId,
      params.productId,
      params.source ?? "amazon_kdp_csv",
      params.filename,
      rowsImported,
      rowsSkippedDuplicate,
      minDate,
      maxDate,
      now,
    ]
  );

  await logAgentEvent({
    productId: params.productId,
    agentName: "SalesAnalyticsAgent",
    level: "success",
    message: `Imported ${rowsImported} Amazon KDP sales rows (${totalUnitsAdded} net units, ₹${totalRoyaltyInrAdded.toFixed(2)} royalties; ${rowsSkippedDuplicate} duplicates skipped).`,
    details: { batchId, filename: params.filename },
  });

  return {
    batchId,
    rowsImported,
    rowsSkippedDuplicate,
    totalUnitsAdded,
    totalRoyaltyInrAdded: Number(totalRoyaltyInrAdded.toFixed(2)),
    dateRangeStart: minDate,
    dateRangeEnd: maxDate,
  };
}

export interface AnalyticsSummary {
  totalNetUnits: number;
  totalUnitsSold: number;
  totalRefunded: number;
  totalKenpPages: number;
  totalRoyaltyInr: number;
  targetUnits30d: number;
  goalProgressPct: number;
  totalAdSpendInr: number;
  attributedRevenueInr: number | null;
  attributedRoas: number | null;
  attributionAvailable: boolean;
  attributionNote: string;
  dailySeries: Array<{
    date: string;
    units: number;
    royaltyInr: number;
  }>;
  marketplaceBreakdown: Array<{ marketplace: string; units: number; royaltyInr: number }>;
}

export async function computeSalesAndAdsAnalytics(product: Product): Promise<AnalyticsSummary> {
  const sales = await listSalesRecords(product.id);
  const campaigns = await listAdCampaigns(product.id);

  const totalUnitsSold = sales.reduce((s, r) => s + r.unitsSold, 0);
  const totalRefunded = sales.reduce((s, r) => s + r.unitsRefunded, 0);
  const totalNetUnits = Math.max(0, totalUnitsSold - totalRefunded);
  const totalKenpPages = sales.reduce((s, r) => s + r.kenpPagesRead, 0);
  const totalRoyaltyInr = Number(sales.reduce((s, r) => s + r.royaltyInrEquiv, 0).toFixed(2));

  const totalAdSpendInr = Number(
    campaigns.reduce((s, c) => s + Number(c.insights.spendInr ?? 0), 0).toFixed(2)
  );

  // Strict attribution integrity: only compute ROAS if explicit attribution tags exist on sales records AND ad spend > 0
  const attributedSales = sales.filter((s) => Boolean(s.attributionTag && s.attributionTag.trim().length > 0));
  const attributedRevenueInr =
    attributedSales.length > 0
      ? Number(attributedSales.reduce((s, r) => s + r.royaltyInrEquiv, 0).toFixed(2))
      : null;

  const attributionAvailable = attributedSales.length > 0 && totalAdSpendInr > 0;
  const attributedRoas =
    attributionAvailable && attributedRevenueInr !== null
      ? Number((attributedRevenueInr / totalAdSpendInr).toFixed(2))
      : null;

  const attributionNote = attributionAvailable
    ? `Verified via ${attributedSales.length} attributed Amazon KDP row(s).`
    : sales.length === 0
      ? "No Amazon KDP sales data imported yet. Import your KDP CSV report to track real units and royalties."
      : totalAdSpendInr === 0
        ? "No Meta Ads spend recorded yet. Comparing organic IG content windows against imported KDP sales."
        : "Amazon KDP rows do not include explicit Amazon Attribution tags; showing unattributed spend vs. total royalties comparison without fabricating ROAS.";

  const byDate = new Map<string, { units: number; royaltyInr: number }>();
  const byMarket = new Map<string, { units: number; royaltyInr: number }>();

  for (const row of sales) {
    const net = Math.max(0, row.unitsSold - row.unitsRefunded);
    const curD = byDate.get(row.saleDate) ?? { units: 0, royaltyInr: 0 };
    curD.units += net;
    curD.royaltyInr = Number((curD.royaltyInr + row.royaltyInrEquiv).toFixed(2));
    byDate.set(row.saleDate, curD);

    const curM = byMarket.get(row.marketplace) ?? { units: 0, royaltyInr: 0 };
    curM.units += net;
    curM.royaltyInr = Number((curM.royaltyInr + row.royaltyInrEquiv).toFixed(2));
    byMarket.set(row.marketplace, curM);
  }

  return {
    totalNetUnits,
    totalUnitsSold,
    totalRefunded,
    totalKenpPages,
    totalRoyaltyInr,
    targetUnits30d: product.targetUnits30d,
    goalProgressPct: Math.min(100, Number(((totalNetUnits / Math.max(1, product.targetUnits30d)) * 100).toFixed(1))),
    totalAdSpendInr,
    attributedRevenueInr,
    attributedRoas,
    attributionAvailable,
    attributionNote,
    dailySeries: Array.from(byDate.entries())
      .map(([date, v]) => ({ date, ...v }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    marketplaceBreakdown: Array.from(byMarket.entries()).map(([marketplace, v]) => ({
      marketplace,
      ...v,
    })),
  };
}

export async function generateBusinessReport(params: {
  product: Product;
  periodType: "daily" | "weekly" | "monthly";
}): Promise<BusinessReport> {
  const { product, periodType } = params;
  const analytics = await computeSalesAndAdsAnalytics(product);
  const content = await listContentItems(product.id);
  const campaigns = await listAdCampaigns(product.id);

  const now = new Date();
  const daysBack = periodType === "daily" ? 1 : periodType === "weekly" ? 7 : 30;
  const start = new Date(now.getTime() - daysBack * 86400_000).toISOString().slice(0, 10);
  const end = now.toISOString().slice(0, 10);

  const publishedCount = content.filter((c) => c.publishStatus === "published").length;
  const pendingApprovalCount = content.filter((c) => c.approvalStatus === "pending_approval").length;
  const activeCampaigns = campaigns.filter((c) => c.status === "ACTIVE").length;
  const pendingCampaigns = campaigns.filter((c) => c.status === "PENDING_APPROVAL").length;

  const summaryMarkdown = [
    `# ${periodType.toUpperCase()} BUSINESS REPORT — ${product.title}`,
    `**Period:** ${start} to ${end} | **Author:** ${product.author}`,
    ``,
    `## 1. Sales & 30-Day Goal Progress`,
    `- **Net Units Sold:** ${analytics.totalNetUnits} / ${analytics.targetUnits30d} (${analytics.goalProgressPct}%)`,
    `- **Total Royalties (INR Equiv):** ₹${analytics.totalRoyaltyInr.toFixed(2)}`,
    `- **KENP Pages Read:** ${analytics.totalKenpPages}`,
    ``,
    `## 2. Instagram & Content Pipeline`,
    `- **Published IG Posts:** ${publishedCount}`,
    `- **Awaiting Your Approval:** ${pendingApprovalCount}`,
    ``,
    `## 3. Meta Ads & Spend Control`,
    `- **Active Campaigns:** ${activeCampaigns} | **Pending Approval:** ${pendingCampaigns}`,
    `- **Total Ad Spend Tracked:** ₹${analytics.totalAdSpendInr.toFixed(2)}`,
    `- **Attributed ROAS:** ${analytics.attributedRoas !== null ? `${analytics.attributedRoas}x` : "Not calculated (no verified attribution tags yet)"}`,
    ``,
    `> **Attribution Integrity Note:** ${analytics.attributionNote}`,
  ].join("\n");

  const id = newId("rep");
  const createdAt = now.toISOString();
  await (await getDb()).execute(
    `INSERT INTO business_reports (id, product_id, period_type, period_start, period_end, summary_markdown, metrics_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      product.id,
      periodType,
      start,
      end,
      summaryMarkdown,
      JSON.stringify({
        ...analytics,
        publishedCount,
        pendingApprovalCount,
        activeCampaigns,
        pendingCampaigns,
      }),
      createdAt,
    ]
  );

  await logAgentEvent({
    productId: product.id,
    agentName: "SalesAnalyticsAgent",
    level: "info",
    message: `Generated ${periodType} business report (${analytics.totalNetUnits}/${analytics.targetUnits30d} units, ₹${analytics.totalAdSpendInr} spend).`,
    details: { reportId: id, periodType },
  });

  return {
    id,
    productId: product.id,
    periodType,
    periodStart: start,
    periodEnd: end,
    summaryMarkdown,
    metrics: {
      ...analytics,
      publishedCount,
      pendingApprovalCount,
      activeCampaigns,
      pendingCampaigns,
    },
    createdAt,
  };
}
