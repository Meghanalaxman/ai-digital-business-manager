import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";

export async function GET() {
  try {
    await ensureSeeded();
    const db = await getDb();
    const row = await db.get<{ count: number | string }>("SELECT COUNT(*) as count FROM products");
    return NextResponse.json({
      ok: true,
      dialect: db.dialect,
      productsCount: Number(row?.count ?? 0),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Health check failed" },
      { status: 500 }
    );
  }
}
