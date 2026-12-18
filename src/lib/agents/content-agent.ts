import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { logAgentEvent } from "@/lib/db/repositories";
import { createCanvaDesignIfConnected } from "@/lib/integrations/canva";
import { generateStructuredJson } from "@/lib/integrations/llm";
import type {
  AutonomySettings,
  ContentItem,
  MarketingStrategy,
  Product,
  ResearchReport,
} from "@/lib/types";

interface GeneratedContentDraft {
  format: ContentItem["format"];
  variantGroup: string;
  variantLabel: string;
  title: string;
  hook: string;
  caption: string;
  cta: string;
  hashtags: string[];
  slides: Array<{ slideNumber: number; headline: string; body: string; visualCue: string }>;
  reelScript: ContentItem["reelScript"];
  suggestedDayOffset: number;
}

export async function runContentCreationAgent(params: {
  product: Product;
  research: ResearchReport;
  strategy: MarketingStrategy;
  settings: AutonomySettings;
  runId?: string | null;
}): Promise<ContentItem[]> {
  const { product, research, strategy, settings, runId = null } = params;

  const result = await generateStructuredJson<{ items: GeneratedContentDraft[] }>({
    systemPrompt: `You are an Instagram & Digital Publishing Content Creation Agent.
STRICT GROUNDING RULE:
- Every post, carousel, and reel script MUST accurately represent ONLY the verified book facts, chapters, author, and URL provided.
- NEVER fabricate reviews, bestseller badges, income guarantees, or nonexistent chapters.
Return JSON: { "items": [...] } with 5 diverse weekly calendar items including A/B caption/hook variations.`,
    userPrompt: JSON.stringify({
      product: {
        title: product.title,
        subtitle: product.subtitle,
        author: product.author,
        salesUrl: product.salesUrl,
        brandVoice: product.brandVoice,
        bookKnowledge: product.bookKnowledge,
      },
      strategy: {
        positioning: strategy.positioning,
        weeklyCalendarTheme: strategy.weeklyCalendarTheme,
        pillars: strategy.messagingPillars,
      },
      hashtags: research.keywordsHashtags.hashtags,
      requiredOutputShape: {
        items: [
          {
            format: "instagram_carousel | instagram_post | instagram_reel | story_sequence",
            variantGroup: "string",
            variantLabel: "A | B",
            title: "string",
            hook: "string",
            caption: "string",
            cta: "string",
            hashtags: ["#string"],
            slides: [{ slideNumber: 1, headline: "string", body: "string", visualCue: "string" }],
            reelScript: null,
            suggestedDayOffset: 1,
          },
        ],
      },
    }),
    fallback: () => ({
      items: [
      {
        format: "instagram_carousel",
        variantGroup: "vg_freelancer_shift",
        variantLabel: "A",
        title: "Why AI Freelancers Stay Stuck (And the Agency Shift)",
        hook: "Stop selling AI prompts by the hour. Here is the 5-step shift to an AI Agency.",
        caption: `Most skilled builders try to sell "AI tasks" instead of business outcomes.\n\nIn "${product.title}", ${product.author} breaks down the exact transition from solo AI experimentation to repeatable client retainers—picking a profitable niche, packaging workflows, and pricing with confidence.\n\nReady to build your roadmap? Grab your copy on Amazon Kindle today.`,
        cta: `Get "${product.title}" on Amazon Kindle (${product.salesUrl}) — link in bio.`,
        hashtags: ["#AIAgency", "#AIAutomation", "#FreelanceToAgency", "#IndiaTech", "#KindleIndia"],
        slides: [
          {
            slideNumber: 1,
            headline: "Why 90% of AI Builders Stay Stuck at Hourly Work",
            body: "Clients don't buy tools. They buy saved hours, faster support, and captured leads.",
            visualCue: "Dark navy backdrop, bold amber headline, clean Kindle book cover badge",
          },
          {
            slideNumber: 2,
            headline: "Step 1: Pick 1 Costly Bottleneck",
            body: "Instead of offering 'everything AI', focus on one repeatable workflow for one industry.",
            visualCue: "Minimalist flowchart diagram showing Niche -> Problem -> Workflow",
          },
          {
            slideNumber: 3,
            headline: "Step 2: Package Outcomes, Not Hours",
            body: "Structure setup + monthly optimization retainers so revenue compounds.",
            visualCue: "Comparison card: Hourly vs Retainer",
          },
          {
            slideNumber: 4,
            headline: "Step 3: Build a Repeatable Delivery SOP",
            body: "Turn your first client build into a documented system you can deploy again.",
            visualCue: "Checklist card with 3 crisp checkmarks",
          },
          {
            slideNumber: 5,
            headline: `Read "${product.title}"`,
            body: `By ${product.author}. Available now on Amazon Kindle India.`,
            visualCue: "Book callout with QR/Amazon Kindle CTA button",
          },
        ],
        reelScript: null,
        suggestedDayOffset: 1,
      },
      {
        format: "instagram_carousel",
        variantGroup: "vg_freelancer_shift",
        variantLabel: "B",
        title: "From Zero Agency Experience to Your First AI Retainer",
        hook: "You don't need a 10-person team to launch an AI agency in 2026.",
        caption: `Starting lean is your biggest advantage.\n\nInside "${product.title}", ${product.author} lays out a step-by-step blueprint covering niche selection, client-ready AI workflow design, pricing retainers, and consistent outreach.\n\nSave this carousel and check out the full eBook on Amazon Kindle.`,
        cta: `Tap the link in bio or search "${product.title}" on Amazon.in.`,
        hashtags: ["#AIEntrepreneur", "#AIAgency", "#BuildInPublic", "#DigitalBusiness", "#BookLaunch"],
        slides: [
          {
            slideNumber: 1,
            headline: "Launch Lean: The Solo AI Agency Blueprint",
            body: "How solo builders turn practical AI workflows into real service businesses.",
            visualCue: "High-contrast typography slide with amber accent bar",
          },
          {
            slideNumber: 2,
            headline: "Niche -> Offer -> Delivery -> Outreach",
            body: "Follow the 4-pillar sequence instead of randomly chasing every new AI model.",
            visualCue: "4-step numbered vertical stack",
          },
          {
            slideNumber: 3,
            headline: "Full Playbook Inside",
            body: `${product.title} by ${product.author} — now on Amazon Kindle.`,
            visualCue: "Clean book showcase card",
          },
        ],
        reelScript: null,
        suggestedDayOffset: 2,
      },
      {
        format: "instagram_reel",
        variantGroup: "vg_reel_myths",
        variantLabel: "A",
        title: "3 Myths Stopping You From Launching an AI Agency",
        hook: "Think you need a PhD in Machine Learning to start an AI agency? Let's fix that in 30 seconds.",
        caption: `Myth 1: You need to train custom models.\nMyth 2: You need massive capital.\nMyth 3: The market is already full.\n\nThe truth? Businesses care about practical workflows that save time and grow revenue. Learn the complete launch playbook in "${product.title}" by ${product.author} on Amazon Kindle.`,
        cta: `Grab the eBook on Amazon Kindle (${product.salesUrl}) — link in bio.`,
        hashtags: ["#AIReels", "#AIAgencyOwner", "#TechIndia", "#SoloFounder", "#AIWorkflows"],
        slides: [],
        reelScript: {
          hook0to3s: "Stop scrolling if you know AI tools—but haven't made your first agency rupee yet.",
          bodyBeats: [
            "03-10s: Businesses aren't paying for fancy prompts. They pay for automated lead follow-up, support triage, and ops efficiency.",
            "10-22s: In 'ZERO TO AI AGENCY OWNER', you get 32 chapters, 19 hands-on tool tutorials (n8n, Make, Zapier, WhatsApp Business Cloud API, Zoho/HubSpot), and 10 end-to-end client projects.",
            "22-27s: No huge team. No fluff. Just a practical builder's blueprint.",
          ],
          ctaClosing: "Link in bio to grab ZERO TO AI AGENCY OWNER on Amazon Kindle today.",
          onScreenText: [
            "AI Skills != AI Income",
            "Sell Business Outcomes",
            "Niche • Offer • Pricing • Outreach",
            "ZERO TO AI AGENCY OWNER — Amazon Kindle",
          ],
          audioMood: "Crisp modern lo-fi tech beat, 110 BPM, subtle whoosh transitions",
          durationSec: 30,
        },
        suggestedDayOffset: 3,
      },
      {
        format: "instagram_post",
        variantGroup: "vg_book_chapters",
        variantLabel: "A",
        title: "Inside the 8-Part, 32-Chapter Roadmap of ZERO TO AI AGENCY OWNER",
        hook: "What's actually inside ZERO TO AI AGENCY OWNER? 8 Parts, 32 Chapters, 19 tool tutorials & 105 prompts.",
        caption: `No vague motivation—just a complete step-by-step handbook to go from absolute zero to a real AI automation agency:\n\n• 19 hands-on tool tutorials (n8n, Make, Zapier, OpenAI API, Zoho & HubSpot CRMs, WhatsApp Business Cloud API)\n• 9 agency revenue models + INR & USD pricing + 1-page proposals & DPDP Act/GDPR basics\n• 10 end-to-end projects, 105 ready-to-use prompts & 30/60/90-day plans\n\nWritten by ${product.author} (First Edition, 2026).\n\nAvailable now on Amazon Kindle.`,
        cta: `Read Chapter 1 sample or get the full eBook at ${product.salesUrl}`,
        hashtags: ["#ZeroToAIAgencyOwner", "#MeghanaLaxman", "#KindleEbook", "#AIAgency", "#EntrepreneurshipIndia"],
        slides: [],
        reelScript: null,
        suggestedDayOffset: 5,
      },
      {
        format: "story_sequence",
        variantGroup: "vg_weekend_sprint",
        variantLabel: "A",
        title: "Weekend Reading Sprint: Plan Your AI Offer",
        hook: "Weekend challenge: Pick your AI agency niche in 48 hours.",
        caption: `Swipe through this weekend's 3-frame reading sprint from "${product.title}" by ${product.author}.`,
        cta: `Open on Amazon Kindle: ${product.salesUrl}`,
        hashtags: ["#WeekendRead", "#AIAgency", "#KindleIndia"],
        slides: [
          { slideNumber: 1, headline: "Weekend Goal", body: "Stop bookmarking tutorials. Pick 1 niche.", visualCue: "Story poll sticker: Freelancer / Marketer / Developer?" },
          { slideNumber: 2, headline: "The Guide", body: `${product.title} walks you through pricing & delivery.`, visualCue: "Book cover + key takeaway bullet" },
          { slideNumber: 3, headline: "Start Reading", body: "Tap the Amazon Kindle link below.", visualCue: "Link sticker -> amazon.in/dp/B0HVPF5QV3" },
        ],
        reelScript: null,
        suggestedDayOffset: 6,
      },
    ],
    }),
  });

  const db = await getDb();
  const created: ContentItem[] = [];
  const now = new Date();
  const approvalStatus: ContentItem["approvalStatus"] = settings.requireApprovalForContentPublish
    ? "pending_approval"
    : "approved";

  for (const draft of (result.data.items ?? []).slice(0, 7)) {
    const id = newId("cnt");
    const scheduledDate = new Date(now.getTime() + Math.max(1, draft.suggestedDayOffset ?? 1) * 86400_000);
    scheduledDate.setUTCHours(4, 30, 0, 0); // 10:00 AM IST

    const canvaDesign = await createCanvaDesignIfConnected({
      title: `${product.title} - ${draft.title}`,
      width: draft.format === "instagram_reel" || draft.format === "story_sequence" ? 1080 : 1080,
      height: draft.format === "instagram_reel" || draft.format === "story_sequence" ? 1920 : 1350,
    });

    const normalizedHashtags = Array.isArray(draft.hashtags) ? draft.hashtags : [];
    const normalizedSlides = Array.isArray(draft.slides) ? draft.slides : [];
    const normalizedReel = draft.reelScript
      ? {
          hook0to3s: String(draft.reelScript.hook0to3s ?? draft.hook ?? ""),
          bodyBeats: Array.isArray(draft.reelScript.bodyBeats) ? draft.reelScript.bodyBeats : [],
          ctaClosing: String(draft.reelScript.ctaClosing ?? draft.cta ?? ""),
          onScreenText: Array.isArray(draft.reelScript.onScreenText)
            ? draft.reelScript.onScreenText
            : [],
          audioMood: String(draft.reelScript.audioMood ?? "Modern lo-fi tech beat"),
          durationSec: Number(draft.reelScript.durationSec ?? 30),
        }
      : null;

    const nowIso = new Date().toISOString();
    await db.execute(
      `INSERT INTO content_items (
        id, product_id, run_id, format, variant_group, variant_label, title, hook, caption, cta,
        hashtags_json, slides_json, reel_script_json, canva_design_id, canva_edit_url,
        approval_status, publish_status, scheduled_for, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        product.id,
        runId,
        draft.format || "instagram_post",
        draft.variantGroup || "vg_default",
        draft.variantLabel || "A",
        draft.title || "Instagram Draft",
        draft.hook || "",
        draft.caption || "",
        draft.cta || `Get "${product.title}" on Amazon Kindle: ${product.salesUrl}`,
        JSON.stringify(normalizedHashtags),
        JSON.stringify(normalizedSlides),
        normalizedReel ? JSON.stringify(normalizedReel) : null,
        canvaDesign?.designId ?? null,
        canvaDesign?.editUrl ?? null,
        approvalStatus,
        "not_scheduled",
        scheduledDate.toISOString(),
        nowIso,
        nowIso,
      ]
    );

    if (approvalStatus === "pending_approval") {
      await db.execute(
        `INSERT INTO approval_requests (
          id, product_id, entity_type, entity_id, title, description, risk_level, financial_impact_inr, payload_json, status, created_at
        ) VALUES (?, ?, 'content_item', ?, ?, ?, 'low', 0, ?, 'pending', ?)`,
        [
          newId("apr"),
          product.id,
          id,
          `Approve IG ${draft.format.replace("instagram_", "")}: ${draft.title}`,
          `Variant ${draft.variantLabel} — "${draft.hook}"`,
          JSON.stringify({ format: draft.format, scheduledFor: scheduledDate.toISOString() }),
          nowIso,
        ]
      );
    }

    created.push({
      id,
      productId: product.id,
      runId,
      format: draft.format,
      variantGroup: draft.variantGroup || "vg_default",
      variantLabel: draft.variantLabel || "A",
      title: draft.title,
      hook: draft.hook,
      caption: draft.caption,
      cta: draft.cta,
      hashtags: draft.hashtags ?? [],
      slides: draft.slides ?? [],
      reelScript: draft.reelScript ?? null,
      canvaDesignId: canvaDesign?.designId ?? null,
      canvaEditUrl: canvaDesign?.editUrl ?? null,
      approvalStatus,
      publishStatus: "not_scheduled",
      scheduledFor: scheduledDate.toISOString(),
      publishedAt: null,
      igMediaId: null,
      igPermalink: null,
      publishError: null,
      metrics: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  await logAgentEvent({
    productId: product.id,
    agentName: "ContentCreationAgent",
    level: "success",
    message: `Generated ${created.length} grounded Instagram content items (Posts, Carousels, Reels, A/B variants) via ${result.provider}.`,
    details: { count: created.length, approvalStatus },
  });

  return created;
}
