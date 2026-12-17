import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db/seed";
import { getPrimaryProduct } from "@/lib/db/repositories";
import { runAutonomousWorkflow } from "@/lib/orchestrator/workflow-engine";

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = (await req.json().catch(() => ({}))) as { productId?: string };
    const productId = body.productId || (await getPrimaryProduct())?.id;
    if (!productId) {
      return NextResponse.json({ error: "No product available" }, { status: 404 });
    }
    const run = await runAutonomousWorkflow({ productId, triggerType: "manual" });
    return NextResponse.json({ run });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Workflow execution failed" },
      { status: 500 }
    );
  }
}
