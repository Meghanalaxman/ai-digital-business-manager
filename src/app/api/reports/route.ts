import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureSeeded } from "@/lib/db/seed";
import { getPrimaryProduct, getProductById } from "@/lib/db/repositories";
import { generateBusinessReport } from "@/lib/agents/sales-analytics-agent";

const schema = z.object({
  productId: z.string().optional(),
  periodType: z.enum(["daily", "weekly", "monthly"]).default("daily"),
});

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = schema.parse(await req.json().catch(() => ({})));
    const product = body.productId ? await getProductById(body.productId) : await getPrimaryProduct();
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const report = await generateBusinessReport({ product, periodType: body.periodType });
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Report generation failed" },
      { status: 400 }
    );
  }
}
