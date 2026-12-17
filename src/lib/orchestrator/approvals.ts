import { getDb } from "@/lib/db";
import { getAutonomySettings, logAgentEvent } from "@/lib/db/repositories";
import { scheduleApprovedPosts } from "@/lib/agents/instagram-agent";
import { launchApprovedCampaign } from "@/lib/agents/meta-ads-agent";
import type { ApprovalRequest } from "@/lib/types";

export async function decideApprovalRequest(params: {
  approvalId: string;
  decision: "approve" | "reject";
  decisionNote?: string;
  decidedBy?: string;
}): Promise<{
  approval: ApprovalRequest;
  executionSummary: string;
}> {
  const db = await getDb();
  const row = await db.get<Record<string, unknown>>(
    "SELECT * FROM approval_requests WHERE id = ?",
    [params.approvalId]
  );
  if (!row) {
    throw new Error("Approval request not found.");
  }

  const approval: ApprovalRequest = {
    id: String(row.id),
    productId: String(row.product_id),
    entityType: row.entity_type as ApprovalRequest["entityType"],
    entityId: String(row.entity_id),
    title: String(row.title),
    description: String(row.description),
    riskLevel: row.risk_level as ApprovalRequest["riskLevel"],
    financialImpactInr: Number(row.financial_impact_inr ?? 0),
    payload: JSON.parse(String(row.payload_json ?? "{}")),
    status: row.status as ApprovalRequest["status"],
    decisionNote: row.decision_note ? String(row.decision_note) : null,
    decidedAt: row.decided_at ? String(row.decided_at) : null,
    createdAt: String(row.created_at),
  };

  if (approval.status !== "pending") {
    throw new Error(`Approval request is already ${approval.status}.`);
  }

  const now = new Date().toISOString();
  const settings = await getAutonomySettings(approval.productId);
  if (!settings) {
    throw new Error("Autonomy settings missing for product.");
  }

  if (params.decision === "reject") {
    await db.execute(
      `UPDATE approval_requests SET status = 'rejected', decision_note = ?, decided_at = ? WHERE id = ?`,
      [params.decisionNote ?? "Rejected by owner", now, approval.id]
    );

    if (approval.entityType === "content_item") {
      await db.execute(
        `UPDATE content_items SET approval_status = 'rejected', updated_at = ? WHERE id = ?`,
        [now, approval.entityId]
      );
    } else if (approval.entityType === "ad_campaign") {
      await db.execute(
        `UPDATE ad_campaigns SET status = 'REJECTED', approval_status = 'rejected', updated_at = ? WHERE id = ?`,
        [now, approval.entityId]
      );
    }

    await logAgentEvent({
      productId: approval.productId,
      agentName: "ApprovalGate",
      level: "warn",
      message: `Rejected: "${approval.title}".`,
      details: { approvalId: approval.id, note: params.decisionNote },
    });

    return {
      approval: { ...approval, status: "rejected", decisionNote: params.decisionNote ?? null, decidedAt: now },
      executionSummary: "Action rejected. No spend or publishing occurred.",
    };
  }

  // Approve & execute permitted downstream transition
  let executionSummary = "Approved.";

  if (approval.entityType === "content_item") {
    await db.execute(
      `UPDATE content_items SET approval_status = 'approved', updated_at = ? WHERE id = ?`,
      [now, approval.entityId]
    );
    const scheduled = await scheduleApprovedPosts({ productId: approval.productId, settings });
    executionSummary = `Content approved (${scheduled > 0 ? "automatically scheduled on calendar" : "ready to publish"}).`;
  } else if (approval.entityType === "ad_campaign") {
    const launchRes = await launchApprovedCampaign({
      campaignId: approval.entityId,
      settings,
      approvedBy: params.decidedBy || "Owner",
      explicitApproval: true,
    });
    executionSummary = launchRes.note;
  } else if (approval.entityType === "optimization_action") {
    await db.execute(
      `UPDATE optimization_recommendations SET status = 'approved' WHERE id = ?`,
      [approval.entityId]
    );
    executionSummary = "Optimization recommendation approved.";
  }

  await db.execute(
    `UPDATE approval_requests SET status = 'executed', decision_note = ?, decided_at = ? WHERE id = ?`,
    [params.decisionNote ?? "Approved by owner", now, approval.id]
  );

  await logAgentEvent({
    productId: approval.productId,
    agentName: "ApprovalGate",
    level: "success",
    message: `Approved & executed: "${approval.title}". ${executionSummary}`,
  });

  return {
    approval: { ...approval, status: "executed", decisionNote: params.decisionNote ?? null, decidedAt: now },
    executionSummary,
  };
}
