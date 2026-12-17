import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { getDb, resetDbConnectionForTests } from "@/lib/db";
import {
  DEFAULT_PRODUCT_ID,
  ensureSeeded,
  resetSeedFlagForTests,
} from "@/lib/db/seed";
import {
  getAutonomySettings,
  getPrimaryProduct,
  listAdCampaigns,
  listApprovalRequests,
  listContentItems,
  listCreativeAssets,
  listResearchReports,
} from "@/lib/db/repositories";
import { assertWithinBudgetCap } from "@/lib/integrations/meta-ads";
import { launchApprovedCampaign } from "@/lib/agents/meta-ads-agent";
import { runAutonomousWorkflow } from "@/lib/orchestrator/workflow-engine";
import { decideApprovalRequest } from "@/lib/orchestrator/approvals";
import {
  computeSalesAndAdsAnalytics,
  importKdpSalesReport,
} from "@/lib/agents/sales-analytics-agent";

beforeEach(async () => {
  await resetDbConnectionForTests();
  resetSeedFlagForTests();
  process.env.DATABASE_URL = ":memory:";
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  await ensureSeeded();
});

afterAll(async () => {
  await resetDbConnectionForTests();
});

describe("BookPilot AI Autonomous Platform", () => {
  it("encrypts and decrypts OAuth/API credentials with AES-256-GCM", () => {
    const token = encryptSecret({ accessToken: "meta_secret_123", igUserId: "999" });
    expect(token.split(".")).toHaveLength(3);
    const decoded = decryptSecret<{ accessToken: string; igUserId: string }>(token);
    expect(decoded).toEqual({ accessToken: "meta_secret_123", igUserId: "999" });
  });

  it("seeds ZERO TO AI AGENCY OWNER with zero fabricated sales", async () => {
    const product = await getPrimaryProduct();
    expect(product).not.toBeNull();
    expect(product?.title).toBe("ZERO TO AI AGENCY OWNER");
    expect(product?.author).toBe("Meghana Laxman");
    expect(product?.asinOrSku).toBe("B0HVPF5QV3");
    expect(product?.targetUnits30d).toBe(100);

    const analytics = await computeSalesAndAdsAnalytics(product!);
    expect(analytics.totalNetUnits).toBe(0);
    expect(analytics.totalRoyaltyInr).toBe(0);
    expect(analytics.attributedRoas).toBeNull();
  });

  it("runs the full 12-step autonomous workflow and pauses spend for human approval", async () => {
    const run = await runAutonomousWorkflow({
      productId: DEFAULT_PRODUCT_ID,
      triggerType: "manual",
    });

    expect(run.status).toBe("waiting_approval");
    expect(run.stepsState).toHaveLength(12);

    const research = await listResearchReports(DEFAULT_PRODUCT_ID);
    expect(research.length).toBeGreaterThanOrEqual(1);

    const content = await listContentItems(DEFAULT_PRODUCT_ID);
    expect(content.length).toBeGreaterThanOrEqual(4);
    expect(content.every((c) => c.approvalStatus === "pending_approval")).toBe(true);

    const assets = await listCreativeAssets(DEFAULT_PRODUCT_ID);
    expect(assets.some((a) => a.aspectRatio === "1:1")).toBe(true);
    expect(assets.some((a) => a.aspectRatio === "4:5")).toBe(true);
    expect(assets.some((a) => a.aspectRatio === "9:16")).toBe(true);

    const campaigns = await listAdCampaigns(DEFAULT_PRODUCT_ID);
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0].status).toBe("PENDING_APPROVAL");

    const approvals = await listApprovalRequests(DEFAULT_PRODUCT_ID);
    expect(approvals.some((a) => a.entityType === "ad_campaign" && a.status === "pending")).toBe(true);
  });

  it("blocks unapproved Meta Ads launch and enforces hard daily/monthly budget caps", async () => {
    await runAutonomousWorkflow({ productId: DEFAULT_PRODUCT_ID, triggerType: "manual" });
    const campaigns = await listAdCampaigns(DEFAULT_PRODUCT_ID);
    const settings = (await getAutonomySettings(DEFAULT_PRODUCT_ID))!;

    await expect(
      launchApprovedCampaign({
        campaignId: campaigns[0].id,
        settings,
        approvedBy: "RogueAgent",
        explicitApproval: false,
      })
    ).rejects.toThrow(/explicit human approval/i);

    expect(() =>
      assertWithinBudgetCap({
        requestedDailyBudgetInr: 700,
        existingActiveDailyBudgetInr: 0,
        currentMonthSpendInr: 0,
        settings,
      })
    ).toThrow(/exceeds max daily cap/i);

    // Explicit approval within budget cap succeeds
    const approvals = await listApprovalRequests(DEFAULT_PRODUCT_ID);
    const adApproval = approvals.find((a) => a.entityType === "ad_campaign")!;
    const decision = await decideApprovalRequest({
      approvalId: adApproval.id,
      decision: "approve",
      decisionNote: "Approved ₹250/day India launch test",
    });
    expect(decision.approval.status).toBe("executed");

    const updatedCampaigns = await listAdCampaigns(DEFAULT_PRODUCT_ID);
    expect(updatedCampaigns[0].status).toBe("ACTIVE");
  });

  it("imports Amazon KDP CSV, deduplicates repeats, and maintains honest attribution", async () => {
    const product = (await getPrimaryProduct())!;
    const csv = [
      "Royalty Date,Title,ASIN,Marketplace,Transaction Type,Units Sold,Units Refunded,KENP Pages Read,Royalty,Currency",
      "2026-12-10,ZERO TO AI AGENCY OWNER,B0HVPF5QV3,Amazon.in,Kindle eBook,5,1,120,837.20,INR",
      "2026-12-11,ZERO TO AI AGENCY OWNER,B0HVPF5QV3,Amazon.com,Kindle eBook,2,0,0,4.00,USD",
    ].join("\n");

    const first = await importKdpSalesReport({
      productId: product.id,
      filename: "kdp-dec.csv",
      content: csv,
    });
    expect(first.rowsImported).toBe(2);
    expect(first.totalUnitsAdded).toBe(6); // (5-1) + 2

    // Re-importing same file skips duplicates
    const second = await importKdpSalesReport({
      productId: product.id,
      filename: "kdp-dec.csv",
      content: csv,
    });
    expect(second.rowsImported).toBe(0);
    expect(second.rowsSkippedDuplicate).toBe(2);

    // Simulate ad spend without attribution tags -> ROAS MUST remain null (never invented)
    const db = await getDb();
    await db.execute(
      `INSERT INTO ad_campaigns (id, product_id, name, objective, status, daily_budget_inr, start_date, targeting_json, placements_json, ad_sets_json, ads_json, insights_json, approval_status, created_at, updated_at)
       VALUES ('cmp_test', ?, 'Test', 'OUTCOME_TRAFFIC', 'ACTIVE', 250, '2026-12-10', '{}', '[]', '[]', '[]', ?, 'approved', '2026-12-10', '2026-12-10')`,
      [product.id, JSON.stringify({ spendInr: 500 })]
    );

    const noAttrAnalytics = await computeSalesAndAdsAnalytics(product);
    expect(noAttrAnalytics.totalNetUnits).toBe(6);
    expect(noAttrAnalytics.attributedRoas).toBeNull();
    expect(noAttrAnalytics.attributionAvailable).toBe(false);

    // Now import a row WITH an explicit Amazon Attribution tag -> ROAS is calculated cleanly
    const attrCsv = [
      "Royalty Date,Marketplace,Units Sold,Units Refunded,Royalty,Currency,Attribution Tag",
      "2026-12-12,Amazon.in,4,0,1000,INR,meta_ig_launch_v1",
    ].join("\n");
    await importKdpSalesReport({
      productId: product.id,
      filename: "kdp-attr.csv",
      content: attrCsv,
      source: "amazon_attribution_csv",
    });
    const attrAnalytics = await computeSalesAndAdsAnalytics(product);
    expect(attrAnalytics.attributionAvailable).toBe(true);
    expect(attrAnalytics.attributedRevenueInr).toBe(1000);
    expect(attrAnalytics.attributedRoas).toBe(2);
  });
});
