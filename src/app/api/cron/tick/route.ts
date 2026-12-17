import { NextRequest, NextResponse } from "next/server";
import {
  runDailyWorkflowTick,
  runInsightsSyncTick,
  runScheduledPublishTick,
  runWeeklyReportTick,
} from "@/worker/daemon";

async function handleCron(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (cronSecret && cronSecret !== "change-me-cron-bearer-secret") {
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
    }
  }

  const job = req.nextUrl.searchParams.get("job") || "publish";
  try {
    if (job === "daily_workflow") {
      await runDailyWorkflowTick();
    } else if (job === "sync_insights") {
      await runInsightsSyncTick();
    } else if (job === "weekly_report") {
      await runWeeklyReportTick();
    } else {
      await runScheduledPublishTick();
    }
    return NextResponse.json({ ok: true, job, ranAt: new Date().toISOString() });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Cron tick failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return handleCron(req);
}

export async function POST(req: NextRequest) {
  return handleCron(req);
}
