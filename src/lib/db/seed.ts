import { newId } from "@/lib/crypto";
import { getDb } from "./index";

export const DEFAULT_PRODUCT_ID = "prod_zero_to_ai_agency";

let seeded = false;

export async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  const db = await getDb();

  const existing = await db.get<{ count: number }>("SELECT COUNT(*) as count FROM products");
  if ((existing?.count ?? 0) === 0) {
    const now = new Date().toISOString();

    await db.execute(
      `INSERT INTO products (
        id, slug, title, subtitle, author, product_type, sales_channel, sales_url,
        asin_or_sku, price_amount, price_currency, target_units_30d, primary_market,
        expansion_markets_json, brand_voice, brand_colors_json, target_audience_json,
        book_knowledge_json, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        DEFAULT_PRODUCT_ID,
        "zero-to-ai-agency-owner",
        "ZERO TO AI AGENCY OWNER",
        "Practical blueprint to launch, price, and scale an AI automation & services agency from scratch",
        "Meghana Laxman",
        "ebook",
        "amazon_kdp",
        "https://www.amazon.in/dp/B0HVPF5QV3",
        "B0HVPF5QV3",
        299,
        "INR",
        100,
        "India",
        JSON.stringify(["US", "UK", "SG", "AE", "CA"]),
        "Direct, practical, builder-focused, zero-hype, encouraging yet grounded in real client delivery and business fundamentals.",
        JSON.stringify({
          primary: "#0F172A",
          accent: "#F59E0B",
          background: "#020617",
          text: "#F8FAFC",
        }),
        JSON.stringify({
          segments: [
            "Indian software engineers & freelancers wanting to package AI skills into recurring agency retainers",
            "Digital marketers & solo consultants adding AI automation offers",
            "Early-stage tech founders & college builders starting a lean AI service business",
          ],
          painPoints: [
            "Confused about how to turn AI tools into a real sellable service rather than random demos",
            "Struggling to pick a profitable niche and price retainers for Indian & global clients",
            "No structured roadmap from first outreach to client delivery and repeatable systems",
          ],
          desires: [
            "Launch an AI agency without massive capital or a big team",
            "Land first paying clients using practical frameworks",
            "Build predictable monthly income from AI services and automation workflows",
          ],
          geoFocus: ["India (Bengaluru, Mumbai, Delhi NCR, Hyderabad, Pune, Tier-2 tech hubs)", "Global English-speaking expansion"],
        }),
        JSON.stringify({
          corePromise:
            "A step-by-step playbook taking readers from zero prior agency background to launching, positioning, pricing, and acquiring clients as an AI Agency Owner.",
          targetReader:
            "Aspiring AI entrepreneurs, freelancers, developers, and marketers in India and globally who want to build an AI service agency.",
          chapters: [
            "1. Why the AI Agency Model Works Right Now",
            "2. Picking a High-Value Niche & Irresistible AI Offer",
            "3. Designing Client-Ready AI Workflows & Service Delivery",
            "4. Pricing, Packaging & Retainer Structures",
            "5. Client Acquisition, Outreach & Authority Marketing",
            "6. Scaling Systems, SOPs & Long-Term Agency Growth",
          ],
          keyTakeaways: [
            "Sell business outcomes (time saved, leads captured, support automated), not raw AI prompts.",
            "Start lean with a single repeatable workflow offer before expanding your service menu.",
            "Use systematic outreach and educational content to build trust with business owners.",
          ],
          readerObjections: [
            "Do I need to be a senior ML engineer? -> No, modern AI agency delivery focuses on workflow integration and business outcomes.",
            "Is the market already saturated? -> Most local and SMB businesses still haven't implemented practical AI workflows.",
          ],
          verifiedFacts: [
            "Book Title: ZERO TO AI AGENCY OWNER",
            "Author: Meghana Laxman",
            "Format: Amazon Kindle eBook (ASIN: B0HVPF5QV3)",
            "Official Store URL: https://www.amazon.in/dp/B0HVPF5QV3",
          ],
          forbiddenClaims: [
            "Never fabricate reader testimonials, Amazon bestseller badges, or guaranteed income numbers.",
            "Never invent chapter details or case studies not verified in this product profile.",
          ],
        }),
        "active",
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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId("auto"),
        DEFAULT_PRODUCT_ID,
        500,
        10000,
        2,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        0,
        1,
        1,
        1,
        JSON.stringify(["IN"]),
        now,
      ]
    );

    const providers = [
      "meta_instagram",
      "meta_ads",
      "canva",
      "gemini",
      "openai",
      "storage_s3",
      "email_resend",
      "telegram",
    ];
    for (const provider of providers) {
      await db.execute(
        `INSERT INTO integration_connections (
          id, provider, status, account_name, account_id, scopes_json, metadata_json, updated_at
        ) VALUES (?, ?, 'disconnected', '', '', '[]', '{}', ?)`,
        [newId("conn"), provider, now]
      );
    }

    const jobs = [
      { name: "daily_autonomous_workflow", cron: "0 8 * * *" },
      { name: "publish_due_instagram_posts", cron: "*/15 * * * *" },
      { name: "sync_meta_insights", cron: "0 */4 * * *" },
      { name: "daily_business_report", cron: "30 20 * * *" },
      { name: "weekly_business_report", cron: "0 9 * * 1" },
    ];
    for (const job of jobs) {
      await db.execute(
        `INSERT INTO scheduled_jobs (id, job_name, cron_expression, enabled, updated_at)
         VALUES (?, ?, ?, 1, ?)`,
        [newId("job"), job.name, job.cron, now]
      );
    }

    await db.execute(
      `INSERT INTO agent_logs (id, product_id, agent_name, level, message, details_json, created_at)
       VALUES (?, ?, 'SystemBootstrap', 'info', ?, ?, ?)`,
      [
        newId("log"),
        DEFAULT_PRODUCT_ID,
        "Initialized ZERO TO AI AGENCY OWNER workspace with strict spend guardrails (max ₹500/day, human approval required for Meta Ads launch/spend).",
        JSON.stringify({ asin: "B0HVPF5QV3", targetUnits30d: 100 }),
        now,
      ]
    );
  }

  seeded = true;
}

export function resetSeedFlagForTests(): void {
  seeded = false;
}
