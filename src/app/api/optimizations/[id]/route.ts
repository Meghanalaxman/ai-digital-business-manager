import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureSeeded();
  const { id } = await context.params;
  const body = (await req.json()) as { status: "applied" | "dismissed" | "approved" };
  const db = await getDb();
  await db.execute("UPDATE optimization_recommendations SET status = ? WHERE id = ?", [
    body.status,
    id,
  ]);
  return NextResponse.json({ ok: true });
}
