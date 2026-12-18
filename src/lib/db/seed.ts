import { newId } from "@/lib/crypto";
import { getDb } from "./index";

export const DEFAULT_PRODUCT_ID = "prod_zero_to_ai_agency";

let seeded = false;
let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const db = await getDb();
    const existing = await db.get<{ count: number | string }>("SELECT COUNT(*) as count FROM products");
    if (Number(existing?.count ?? 0) === 0) {
      const now = new Date().toISOString();

      await db.execute(
        `INSERT INTO products (
          id, slug, title, subtitle, author, product_type, sales_channel, sales_url,
          asin_or_sku, price_amount, price_currency, target_units_30d, primary_market,
          expansion_markets_json, brand_voice, brand_colors_json, target_audience_json,
          book_knowledge_json, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT DO NOTHING`,
      [
        DEFAULT_PRODUCT_ID,
        "zero-to-ai-agency-owner",
        "ZERO TO AI AGENCY OWNER",
        "The Complete Beginner's Guide to Learning Artificial Intelligence, Building an AI Automation Agency, Finding Clients and Making Money Online",
        "Meghana Laxman",
        "ebook",
        "amazon_kdp",
        "https://www.amazon.in/dp/B0HVPF5QV3",
        "B0HVPF5QV3",
        4.99,
        "USD",
        100,
        "India",
        JSON.stringify(["US", "UK", "SG", "AE", "CA"]),
        "Direct, practical, builder-focused, zero-hype, encouraging yet grounded in real client delivery, DPDP Act/GDPR compliance, and business fundamentals.",
        JSON.stringify({
          primary: "#0F172A",
          accent: "#F59E0B",
          background: "#020617",
          text: "#F8FAFC",
        }),
        JSON.stringify({
          segments: [
            "Beginners & freelancers in India and worldwide wanting to go from zero to building, pricing, and launching an AI automation agency",
            "Non-coders & digital marketers adding n8n, Make, Zapier, Zoho/HubSpot CRM, and WhatsApp Business Cloud API services",
            "Early-stage solo builders seeking 9 agency revenue models, monthly retainers, and INR/USD pricing frameworks",
          ],
          painPoints: [
            "Watching endless AI videos and testing ChatGPT for fun without knowing how to turn AI tools into a paid client service",
            "Unsure how to connect JSON, REST APIs, webhooks, n8n/Make/Zapier, CRMs, and WhatsApp bots into working business systems",
            "No structured scripts for cold outreach, 15–20 minute discovery calls, 1-page proposals, contracts, or DPDP Act/GDPR data privacy",
          ],
          desires: [
            "Build working AI automation systems without inventing AI models or writing thousands of lines of code",
            "Follow 19 hands-on tool tutorials, 10 end-to-end client projects, and 105 ready-to-use prompts",
            "Follow clear 30-day learning, 60-day launch, and 90-day growth plans to land paying retainers",
          ],
          geoFocus: ["India (Bengaluru, Mumbai, Delhi NCR, Hyderabad, Pune, Tier-2 tech hubs)", "Global English-speaking expansion (USD/GBP/SGD/AED/CAD)"],
        }),
        JSON.stringify({
          corePromise:
            "Go from absolute zero to building, pricing, and launching a real AI automation agency—without inventing AI models or writing thousands of lines of code. First Edition (2026): 8 Parts, 32 Chapters, ~100 pages, 19 hands-on tool tutorials, 10 end-to-end projects, and 105 ready-to-use prompts.",
          targetReader:
            "Beginners, freelancers, developers, and marketers in India and globally who want to learn practical AI, build automation systems, find clients, and earn recurring agency income.",
          chapters: [
            "PART 1 (Ch 1–3): Understanding AI & the AI Agency Business (AI vs automation, 3-layer solution model, 5 paid business problems, DPDP Act/GDPR basics)",
            "PART 2 (Ch 4–6): Learning AI from Absolute Zero (Generative AI, R-C-T-F & few-shot prompting, Google Sheets, Forms & Basic Python — Tutorials 1–5)",
            "PART 3 (Ch 7–13): Automation Tools, APIs, Webhooks, Chatbots & AI Agents (JSON, REST APIs, OpenAI API, n8n, Make, Zapier, Zoho & HubSpot CRMs, WhatsApp Business Cloud API, autonomous AI agents — Tutorials 6–19)",
            "PART 4 (Ch 14–16): Building & Launching an AI Agency (4-criteria niche scorecard, 3-asset portfolio from zero, client-owned accounts rule)",
            "PART 5 (Ch 17–19): Developing AI Services Businesses Will Pay For (9 agency revenue models, INR & USD pricing benchmarks, retainers & scope control)",
            "PART 6 (Ch 20–23): Finding Clients, Sales, Proposals & Closing (Google Maps/LinkedIn/IG 3-minute audit, cold email & DM templates, 5-step discovery call script, 1-page proposal)",
            "PART 7 (Ch 24–27): Client Delivery, Privacy, Legal, Finances & Scaling (5-step onboarding, DPDP Act 2023/2025 & GDPR hygiene, contracts, INR & international payments, SOPs)",
            "PART 8 (Ch 28–32): 10 End-to-End Projects, 105 Prompts & 30/60/90-Day Plans (WhatsApp bots, AI lead & email systems, PDF invoice processing, real estate lead qualification, launch kit)",
          ],
          keyTakeaways: [
            "19 hands-on tool tutorials: JSON, REST APIs, webhooks, OpenAI API, n8n, Make, Zapier, Zoho & HubSpot CRMs, WhatsApp Business Cloud API, chatbots, and autonomous AI agents.",
            "Business & client playbook: 9 agency revenue models, INR & USD pricing benchmarks, 15–20 min discovery call scripts, 1-page proposals, contracts, and DPDP Act/GDPR privacy essentials.",
            "10 end-to-end projects + 105 categorized prompts + 30-day learning, 60-day launch, and 90-day growth plans.",
          ],
          readerObjections: [
            "Do I need to be a senior programmer? -> No—the book teaches non-coders and beginners step by step using no-code/low-code tools (n8n, Make, Zapier) plus basic Python.",
            "Will I just learn theory? -> No—you get 19 hands-on tool tutorials, 10 complete end-to-end client projects, outreach scripts, proposals, and 105 ready-to-use prompts.",
          ],
          verifiedFacts: [
            "Full Title: Zero to AI Agency Owner: The Complete Beginner's Guide to Learning Artificial Intelligence, Building an AI Automation Agency, Finding Clients and Making Money Online",
            "Author: Meghana Laxman (First Edition, 2026 — 8 Parts, 32 Chapters, ~100 pages)",
            "Format: Amazon Kindle eBook (ASIN: B0HVPF5QV3, KDP Select enrolled, $4.99 USD on KDP Bookshelf; confirm exact INR price on Amazon.in before running price-specific ads)",
            "Official Store URL: https://www.amazon.in/dp/B0HVPF5QV3",
          ],
          forbiddenClaims: [
            "Never fabricate reader reviews, Amazon bestseller badges, or guaranteed income numbers.",
            "Never quote an unverified INR price in ad copy until Meghana confirms the live Amazon.in INR price.",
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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT DO NOTHING`,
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
        ) VALUES (?, ?, 'disconnected', '', '', '[]', '{}', ?)
        ON CONFLICT DO NOTHING`,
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
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT DO NOTHING`,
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
  })();

  try {
    await seedPromise;
  } finally {
    seedPromise = null;
  }
}

export function resetSeedFlagForTests(): void {
  seeded = false;
  seedPromise = null;
}
