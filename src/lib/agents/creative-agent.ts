import { newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { logAgentEvent } from "@/lib/db/repositories";
import { generateLiveAiImage } from "@/lib/integrations/llm";
import { uploadAssetToStorage } from "@/lib/integrations/storage";
import type { ContentItem, CreativeAsset, Product } from "@/lib/types";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxChars) {
      current = (current + " " + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function renderBrandedAdSvg(params: {
  product: Product;
  headline: string;
  subline: string;
  ctaLabel: string;
  variantLabel: string;
  width: number;
  height: number;
  badge: string;
}): Buffer {
  const { product, headline, subline, ctaLabel, variantLabel, width, height, badge } = params;
  const bg = product.brandColors.background || "#020617";
  const primary = product.brandColors.primary || "#0F172A";
  const accent = product.brandColors.accent || "#F59E0B";
  const textCol = product.brandColors.text || "#F8FAFC";

  const headlineLines = wrapLines(headline, width > 1000 ? 22 : 20, 4);
  const subLines = wrapLines(subline, 36, 3);
  const titleFontSize = Math.round(width * 0.068);
  const subFontSize = Math.round(width * 0.032);
  const startY = Math.round(height * 0.28);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="100%" stop-color="${primary}"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${accent}"/>
      <stop offset="100%" stop-color="#F97316"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>
  <circle cx="${Math.round(width * 0.88)}" cy="${Math.round(height * 0.14)}" r="${Math.round(width * 0.24)}" fill="${accent}" fill-opacity="0.12"/>
  <circle cx="${Math.round(width * 0.12)}" cy="${Math.round(height * 0.86)}" r="${Math.round(width * 0.20)}" fill="#38BDF8" fill-opacity="0.08"/>

  <!-- Top Pill Badge -->
  <rect x="72" y="72" width="${Math.min(width - 144, 520)}" height="54" rx="27" fill="${accent}" fill-opacity="0.18" stroke="${accent}" stroke-width="2"/>
  <text x="102" y="107" fill="${accent}" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="1.5">${escapeXml(badge.toUpperCase())} • VARIANT ${escapeXml(variantLabel)}</text>

  <!-- Headline -->
  ${headlineLines
    .map(
      (line, idx) =>
        `<text x="72" y="${startY + idx * (titleFontSize + 14)}" fill="${textCol}" font-family="Inter, Arial, sans-serif" font-size="${titleFontSize}" font-weight="800">${escapeXml(line)}</text>`
    )
    .join("\n  ")}

  <!-- Accent Divider -->
  <rect x="72" y="${startY + headlineLines.length * (titleFontSize + 14) + 18}" width="140" height="8" rx="4" fill="url(#accentGrad)"/>

  <!-- Subline -->
  ${subLines
    .map(
      (line, idx) =>
        `<text x="72" y="${startY + headlineLines.length * (titleFontSize + 14) + 74 + idx * (subFontSize + 12)}" fill="#CBD5E1" font-family="Inter, Arial, sans-serif" font-size="${subFontSize}" font-weight="500">${escapeXml(line)}</text>`
    )
    .join("\n  ")}

  <!-- Book Card Footer -->
  <rect x="72" y="${height - 250}" width="${width - 144}" height="178" rx="24" fill="#0B1220" stroke="#1E293B" stroke-width="2"/>
  <text x="108" y="${height - 190}" fill="${accent}" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="700">AMAZON KINDLE EBOOK • BY ${escapeXml(product.author.toUpperCase())}</text>
  <text x="108" y="${height - 142}" fill="${textCol}" font-family="Inter, Arial, sans-serif" font-size="34" font-weight="800">${escapeXml(product.title)}</text>
  <rect x="108" y="${height - 118}" width="320" height="36" rx="18" fill="url(#accentGrad)"/>
  <text x="130" y="${height - 93}" fill="#020617" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="800">${escapeXml(ctaLabel)}</text>
</svg>`;

  return Buffer.from(svg, "utf8");
}

export async function runCreativeAndVideoAgent(params: {
  product: Product;
  contentItems?: ContentItem[];
}): Promise<CreativeAsset[]> {
  const { product, contentItems = [] } = params;
  const db = await getDb();
  const created: CreativeAsset[] = [];

  const specs: Array<{
    assetType: CreativeAsset["assetType"];
    aspectRatio: CreativeAsset["aspectRatio"];
    width: number;
    height: number;
    variantLabel: string;
    headline: string;
    subline: string;
    badge: string;
    contentItemId: string | null;
  }> = [
    {
      assetType: "ad_image",
      aspectRatio: "1:1",
      width: 1080,
      height: 1080,
      variantLabel: "A",
      headline: "Turn AI Skills Into Recurring Agency Retainers",
      subline: "Step-by-step client workflows, pricing & outreach without big-team overhead.",
      badge: "Feed Square 1:1",
      contentItemId: contentItems[0]?.id ?? null,
    },
    {
      assetType: "ad_image",
      aspectRatio: "4:5",
      width: 1080,
      height: 1350,
      variantLabel: "B",
      headline: "Stop Selling Hourly AI Prompts. Build an Agency.",
      subline: `The practical roadmap inside ${product.title} on Amazon Kindle.`,
      badge: "Feed Portrait 4:5",
      contentItemId: contentItems[1]?.id ?? null,
    },
    {
      assetType: "reel_cover",
      aspectRatio: "9:16",
      width: 1080,
      height: 1920,
      variantLabel: "C",
      headline: "Read the 32-Chapter, 19-Tutorial Handbook for Solo Builders.",
      subline: "Learn n8n, Make, Zapier, WhatsApp bots, INR/USD pricing & 10 real client projects.",
      badge: "Reels / Stories 9:16",
      contentItemId: contentItems.find((c) => c.format === "instagram_reel")?.id ?? null,
    },
  ];

  for (const spec of specs) {
    const id = newId("ast");
    const prompt = `Editorial dark-mode tech book promotion graphic for "${product.title}" by ${product.author}. Theme: ${spec.headline}. High contrast navy and warm amber palette, minimalist geometric layout, no garbled text.`;

    // Try live image generation API (Gemini Imagen / OpenAI Images) first, else crisp branded SVG stored in Cloud/Local Storage
    const liveImg = await generateLiveAiImage({
      prompt,
      aspectRatio: spec.aspectRatio,
    });

    const isLive = Boolean(liveImg);
    const ext = isLive ? "png" : "svg";
    const buffer = liveImg
      ? liveImg.buffer
      : renderBrandedAdSvg({
          product,
          headline: spec.headline,
          subline: spec.subline,
          ctaLabel:
            product.priceAmount > 0
              ? `Get on Amazon Kindle (${product.priceCurrency === "USD" ? "$" : product.priceCurrency === "INR" ? "₹" : `${product.priceCurrency} `}${product.priceAmount})`
              : "Get on Amazon Kindle",
          variantLabel: spec.variantLabel,
          width: spec.width,
          height: spec.height,
          badge: spec.badge,
        });

    const stored = await uploadAssetToStorage({
      key: `${product.slug}/${id}-${spec.aspectRatio.replace(":", "x")}.${ext}`,
      body: buffer,
      contentType: liveImg ? liveImg.mimeType : "image/svg+xml",
    });

    const now = new Date().toISOString();
    await db.execute(
      `INSERT INTO creative_assets (
        id, product_id, content_item_id, asset_type, aspect_ratio, variant_label, prompt_used,
        provider, storage_key, public_url, mime_type, width, height, storyboard_json, metadata_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        product.id,
        spec.contentItemId,
        spec.assetType,
        spec.aspectRatio,
        spec.variantLabel,
        prompt,
        liveImg ? `${liveImg.provider}+${stored.provider}` : `branded_svg+${stored.provider}`,
        stored.storageKey,
        stored.publicUrl,
        liveImg ? liveImg.mimeType : "image/svg+xml",
        spec.width,
        spec.height,
        null,
        JSON.stringify({ headline: spec.headline, badge: spec.badge }),
        now,
      ]
    );

    created.push({
      id,
      productId: product.id,
      contentItemId: spec.contentItemId,
      assetType: spec.assetType,
      aspectRatio: spec.aspectRatio,
      variantLabel: spec.variantLabel,
      promptUsed: prompt,
      provider: liveImg ? `${liveImg.provider}+${stored.provider}` : `branded_svg+${stored.provider}`,
      storageKey: stored.storageKey,
      publicUrl: stored.publicUrl,
      mimeType: liveImg ? liveImg.mimeType : "image/svg+xml",
      width: spec.width,
      height: spec.height,
      storyboard: null,
      metadata: { headline: spec.headline, badge: spec.badge },
      createdAt: now,
    });
  }

  // Also create a 9:16 Video Concept & Storyboard Asset
  const videoId = newId("vid");
  const storyboard = [
    {
      scene: 1,
      timeRange: "0:00 - 0:03",
      visual: "Split-screen: Left shows messy AI prompts; Right shows clean client retainer dashboard.",
      voiceover: "Knowing AI tools won't pay your bills—packaging business outcomes will.",
      overlayText: "AI Prompts != Agency Revenue",
    },
    {
      scene: 2,
      timeRange: "0:03 - 0:12",
      visual: "Animated 4-step pipeline: Niche -> Workflow Offer -> Pricing -> Outreach.",
      voiceover: `Inside ${product.title}, ${product.author} covers 32 chapters, 19 tool tutorials, 10 end-to-end projects, and 105 ready-to-use prompts.`,
      overlayText: "32 Chapters • 19 Tutorials • 10 Projects",
    },
    {
      scene: 3,
      timeRange: "0:12 - 0:22",
      visual: "Book cover spotlight with Amazon Kindle badge & chapter highlight cards.",
      voiceover: "Learn how to structure client-ready workflows and price retainers with confidence.",
      overlayText: `${product.title} • Amazon Kindle`,
    },
    {
      scene: 4,
      timeRange: "0:22 - 0:28",
      visual: "Clean call-to-action frame pointing to Amazon Kindle link.",
      voiceover: "Start building your AI agency today. Link below to grab your copy on Amazon.",
      overlayText: "Read Now on Amazon.in",
    },
  ];

  const storyboardBuffer = renderBrandedAdSvg({
    product,
    headline: "30s Promo Video Storyboard & Reels Concept",
    subline: "4-Scene high-retention vertical ad concept ready for filming or Veo/Runway generation.",
    ctaLabel: "Video Concept 9:16",
    variantLabel: "V1",
    width: 1080,
    height: 1920,
    badge: "Video Storyboard",
  });
  const storedVidCover = await uploadAssetToStorage({
    key: `${product.slug}/${videoId}-storyboard.svg`,
    body: storyboardBuffer,
    contentType: "image/svg+xml",
  });
  const now = new Date().toISOString();

  await db.execute(
    `INSERT INTO creative_assets (
      id, product_id, content_item_id, asset_type, aspect_ratio, variant_label, prompt_used,
      provider, storage_key, public_url, mime_type, width, height, storyboard_json, metadata_json, created_at
    ) VALUES (?, ?, ?, 'video_storyboard', '9:16', 'V1', ?, ?, ?, ?, 'image/svg+xml', 1080, 1920, ?, ?, ?)`,
    [
      videoId,
      product.id,
      contentItems.find((c) => c.format === "instagram_reel")?.id ?? null,
      `9:16 Reels ad storyboard for ${product.title}`,
      `storyboard_engine+${storedVidCover.provider}`,
      storedVidCover.storageKey,
      storedVidCover.publicUrl,
      JSON.stringify(storyboard),
      JSON.stringify({ durationSec: 28 }),
      now,
    ]
  );

  created.push({
    id: videoId,
    productId: product.id,
    contentItemId: contentItems.find((c) => c.format === "instagram_reel")?.id ?? null,
    assetType: "video_storyboard",
    aspectRatio: "9:16",
    variantLabel: "V1",
    promptUsed: `9:16 Reels ad storyboard for ${product.title}`,
    provider: `storyboard_engine+${storedVidCover.provider}`,
    storageKey: storedVidCover.storageKey,
    publicUrl: storedVidCover.publicUrl,
    mimeType: "image/svg+xml",
    width: 1080,
    height: 1920,
    storyboard,
    metadata: { durationSec: 28 },
    createdAt: now,
  });

  await logAgentEvent({
    productId: product.id,
    agentName: "CreativeAndVideoAgent",
    level: "success",
    message: `Generated ${created.length} creative & video assets across 1:1, 4:5, and 9:16 formats in cloud/object storage.`,
    details: { assetIds: created.map((c) => c.id) },
  });

  return created;
}
