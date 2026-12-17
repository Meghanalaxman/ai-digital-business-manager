import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAutonomySettings, mapContentRow } from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";
import { publishDueInstagramPosts } from "@/lib/agents/instagram-agent";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const body = (await req.json()) as {
      caption?: string;
      hook?: string;
      cta?: string;
      scheduledFor?: string;
    };
    const db = await getDb();
    const row = await db.get<Record<string, unknown>>("SELECT * FROM content_items WHERE id = ?", [id]);
    if (!row) return NextResponse.json({ error: "Content item not found" }, { status: 404 });

    const existing = mapContentRow(row);
    const now = new Date().toISOString();
    await db.execute(
      `UPDATE content_items SET caption = ?, hook = ?, cta = ?, scheduled_for = ?, updated_at = ? WHERE id = ?`,
      [
        body.caption ?? existing.caption,
        body.hook ?? existing.hook,
        body.cta ?? existing.cta,
        body.scheduledFor ?? existing.scheduledFor,
        now,
        id,
      ]
    );
    const updated = await db.get<Record<string, unknown>>("SELECT * FROM content_items WHERE id = ?", [id]);
    return NextResponse.json({ item: updated ? mapContentRow(updated) : null });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update content" },
      { status: 400 }
    );
  }
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const db = await getDb();
    const row = await db.get<Record<string, unknown>>("SELECT * FROM content_items WHERE id = ?", [id]);
    if (!row) return NextResponse.json({ error: "Content item not found" }, { status: 404 });

    const item = mapContentRow(row);
    if (item.approvalStatus !== "approved") {
      return NextResponse.json(
        { error: "Content must be approved before publishing to Instagram." },
        { status: 403 }
      );
    }

    const settings = await getAutonomySettings(item.productId);
    if (!settings) {
      return NextResponse.json({ error: "Autonomy settings not found" }, { status: 404 });
    }

    const result = await publishDueInstagramPosts({
      productId: item.productId,
      settings,
      forceContentId: item.id,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Publish failed" },
      { status: 500 }
    );
  }
}
