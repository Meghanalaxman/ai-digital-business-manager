import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureSeeded } from "@/lib/db/seed";
import { decideApprovalRequest } from "@/lib/orchestrator/approvals";

const schema = z.object({
  decision: z.enum(["approve", "reject"]),
  decisionNote: z.string().optional(),
  decidedBy: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = schema.parse(await req.json());
    const result = await decideApprovalRequest({
      approvalId: id,
      decision: body.decision,
      decisionNote: body.decisionNote,
      decidedBy: body.decidedBy || "Owner",
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Approval action failed" },
      { status: 400 }
    );
  }
}
