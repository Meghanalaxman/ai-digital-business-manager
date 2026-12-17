import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { getProductById, listProducts, logAgentEvent } from "@/lib/db/repositories";
import { ensureSeeded } from "@/lib/db/seed";

const createProductSchema = z.object({
  title: z.string().min(2),
  subtitle: z.string().optional().default(""),
  author: z.string().min(1),
  productType: z.enum(["ebook", "course", "template", "digital_download", "other"]),
  salesChannel: z.enum(["amazon_kdp", "gumroad", "shopify", "stripe", "other"]),
  salesUrl: z.string().url(),
  asinOrSku: z.string().optional().default(""),
  priceAmount: z.number().nonnegative(),
  priceCurrency: z.string().min(3).max(5).default("INR"),
  targetUnits30d: z.number().int().positive().default(100),
  primaryMarket: z.string().default("India"),
  expansionMarkets: z.array(z.string()).optional().default(["US", "UK"]),
  brandVoice: z.string().optional().default("Practical, clear, and results-focused."),
  corePromise: z.string().optional().default(""),
  chapters: z.array(z.string()).optional().default([]),
});

export async function GET() {
  await ensureSeeded();
  const products = await listProducts();
  return NextResponse.json({ products });
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = createProductSchema.parse(await req.json());
    const db = await getDb();
    const id = newId("prod");
    const slug = `${body.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-${id.slice(-4)}`;
    const now = new Date().toISOString();

    await db.execute(
      `INSERT INTO products (
        id, slug, title, subtitle, author, product_type, sales_channel, sales_url,
        asin_or_sku, price_amount, price_currency, target_units_30d, primary_market,
        expansion_markets_json, brand_voice, brand_colors_json, target_audience_json,
        book_knowledge_json, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      [
        id,
        slug,
        body.title,
        body.subtitle,
        body.author,
        body.productType,
        body.salesChannel,
        body.salesUrl,
        body.asinOrSku,
        body.priceAmount,
        body.priceCurrency,
        body.targetUnits30d,
        body.primaryMarket,
        JSON.stringify(body.expansionMarkets),
        body.brandVoice,
        JSON.stringify({ primary: "#0F172A", accent: "#F59E0B", background: "#020617", text: "#F8FAFC" }),
        JSON.stringify({ segments: [], painPoints: [], desires: [], geoFocus: [body.primaryMarket] }),
        JSON.stringify({
          corePromise: body.corePromise || body.subtitle || body.title,
          targetReader: "Digital buyers & builders",
          chapters: body.chapters,
          keyTakeaways: [],
          readerObjections: [],
          verifiedFacts: [`Title: ${body.title}`, `Author: ${body.author}`, `URL: ${body.salesUrl}`],
          forbiddenClaims: ["Do not invent reviews or income guarantees."],
        }),
        now,
        now,
      ]
    );

    await db.execute(
      `INSERT INTO autonomy_settings (
        id, product_id, max_daily_ad_budget_inr, max_monthly_ad_budget_inr, max_daily_ig_posts,
        auto_research, auto_generate_content, auto_generate_creatives, auto_prepare_campaigns,
        auto_schedule_approved_posts, auto_publish_approved_posts, auto_generate_reports,
        auto_apply_low_risk_optimizations, require_approval_for_ad_launch,
        require_approval_for_budget_increase, require_approval_for_content_publish,
        active_markets_json, updated_at
      ) VALUES (?, ?, 500, 10000, 2, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, '["IN"]', ?)`,
      [newId("auto"), id, now]
    );

    await logAgentEvent({
      productId: id,
      agentName: "ProductCatalog",
      level: "success",
      message: `Added new ${body.productType} product: "${body.title}".`,
    });

    const product = await getProductById(id);
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = (await req.json()) as {
      productId: string;
      title?: string;
      subtitle?: string;
      priceAmount?: number;
      priceCurrency?: string;
      targetUnits30d?: number;
      brandVoice?: string;
      bookKnowledge?: Record<string, unknown>;
    };
    const existing = await getProductById(body.productId);
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    const db = await getDb();
    const now = new Date().toISOString();
    await db.execute(
      `UPDATE products
       SET title = ?, subtitle = ?, price_amount = ?, price_currency = ?, target_units_30d = ?, brand_voice = ?, book_knowledge_json = ?, updated_at = ?
       WHERE id = ?`,
      [
        body.title ?? existing.title,
        body.subtitle ?? existing.subtitle,
        body.priceAmount ?? existing.priceAmount,
        body.priceCurrency ?? existing.priceCurrency,
        body.targetUnits30d ?? existing.targetUnits30d,
        body.brandVoice ?? existing.brandVoice,
        JSON.stringify(body.bookKnowledge ?? existing.bookKnowledge),
        now,
        existing.id,
      ]
    );
    const updated = await getProductById(existing.id);
    return NextResponse.json({ product: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 400 }
    );
  }
}
