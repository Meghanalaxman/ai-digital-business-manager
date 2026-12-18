import { getDb } from "@/lib/db";
import { logAgentEvent, mapContentRow } from "@/lib/db/repositories";
import {
  fetchInstagramAccountInsights,
  publishToInstagramGraphApi,
} from "@/lib/integrations/meta-oauth";
import type { AutonomySettings, ContentItem } from "@/lib/types";

/**
 * Schedules approved posts that aren't scheduled yet, respecting maxDailyIgPosts.
 */
export async function scheduleApprovedPosts(params: {
  productId: string;
  settings: AutonomySettings;
}): Promise<number> {
  if (!params.settings.autoScheduleApprovedPosts) return 0;
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    `SELECT * FROM content_items
     WHERE product_id = ? AND approval_status = 'approved' AND publish_status = 'not_scheduled'
     ORDER BY created_at ASC`,
    [params.productId]
  );

  let scheduledCount = 0;
  const now = new Date().toISOString();

  for (const row of rows) {
    const item = mapContentRow(row);
    const targetDay = (item.scheduledFor || now).slice(0, 10);
    const sameDayCount = await db.get<{ count: number | string }>(
      `SELECT COUNT(*) as count FROM content_items
       WHERE product_id = ? AND publish_status IN ('scheduled', 'published') AND substr(scheduled_for, 1, 10) = ?`,
      [params.productId, targetDay]
    );
    if (Number(sameDayCount?.count ?? 0) >= params.settings.maxDailyIgPosts) {
      continue;
    }

    await db.execute(
      `UPDATE content_items SET publish_status = 'scheduled', updated_at = ? WHERE id = ?`,
      [now, item.id]
    );
    scheduledCount += 1;
  }

  if (scheduledCount > 0) {
    await logAgentEvent({
      productId: params.productId,
      agentName: "InstagramPublishingAgent",
      level: "info",
      message: `Scheduled ${scheduledCount} approved Instagram post(s) within daily limit (${params.settings.maxDailyIgPosts}/day).`,
    });
  }

  return scheduledCount;
}

/**
 * Publishes approved & due scheduled Instagram posts through the official Instagram Graph API.
 */
export async function publishDueInstagramPosts(params: {
  productId: string;
  settings: AutonomySettings;
  forceContentId?: string;
}): Promise<{ published: number; failed: number; errors: string[] }> {
  const db = await getDb();
  const nowIso = new Date().toISOString();

  const rows = params.forceContentId
    ? await db.query<Record<string, unknown>>(
        `SELECT * FROM content_items WHERE product_id = ? AND id = ?`,
        [params.productId, params.forceContentId]
      )
    : await db.query<Record<string, unknown>>(
        `SELECT * FROM content_items
         WHERE product_id = ? AND approval_status = 'approved'
           AND publish_status = 'scheduled' AND scheduled_for <= ?`,
        [params.productId, nowIso]
      );

  let published = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const row of rows) {
    const item: ContentItem = mapContentRow(row);
    if (item.approvalStatus !== "approved") {
      errors.push(`Post "${item.title}" cannot be published because approvalStatus is ${item.approvalStatus}.`);
      failed += 1;
      continue;
    }

    // Check daily publish cap
    const today = nowIso.slice(0, 10);
    const todayPub = await db.get<{ count: number | string }>(
      `SELECT COUNT(*) as count FROM content_items
       WHERE product_id = ? AND publish_status = 'published' AND substr(published_at, 1, 10) = ?`,
      [params.productId, today]
    );
    if (Number(todayPub?.count ?? 0) >= params.settings.maxDailyIgPosts) {
      errors.push(`Daily Instagram publish cap (${params.settings.maxDailyIgPosts}) reached for ${today}.`);
      continue;
    }

    // Find linked creative assets with public URLs
    const assets = await db.query<{ public_url: string; asset_type: string }>(
      `SELECT public_url, asset_type FROM creative_assets WHERE product_id = ? AND (content_item_id = ? OR content_item_id IS NULL) ORDER BY created_at DESC LIMIT 5`,
      [params.productId, item.id]
    );
    const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
    const imageUrls = assets
      .filter((a) => a.asset_type !== "video_clip")
      .map((a) => (a.public_url.startsWith("http") ? a.public_url : `${baseUrl}${a.public_url}`));

    const captionFull = `${item.caption}\n\n${item.cta}\n\n${item.hashtags.join(" ")}`.trim();

    try {
      const res = await publishToInstagramGraphApi({
        format: item.format,
        caption: captionFull,
        imageUrls,
      });

      const pubNow = new Date().toISOString();
      await db.execute(
        `UPDATE content_items
         SET publish_status = 'published', published_at = ?, ig_media_id = ?, ig_permalink = ?, publish_error = NULL, updated_at = ?
         WHERE id = ?`,
        [pubNow, res.igMediaId, res.permalink, pubNow, item.id]
      );
      published += 1;

      await logAgentEvent({
        productId: params.productId,
        agentName: "InstagramPublishingAgent",
        level: "success",
        message: `Published "${item.title}" to Instagram via official Graph API (Media ID: ${res.igMediaId}).`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown Instagram publish error";
      errors.push(msg);
      failed += 1;
      await db.execute(
        `UPDATE content_items SET publish_status = 'failed', publish_error = ?, updated_at = ? WHERE id = ?`,
        [msg, new Date().toISOString(), item.id]
      );
      await logAgentEvent({
        productId: params.productId,
        agentName: "InstagramPublishingAgent",
        level: "warn",
        message: `Could not publish "${item.title}": ${msg}`,
      });
    }
  }

  return { published, failed, errors };
}

export async function syncInstagramInsights(productId: string) {
  const insights = await fetchInstagramAccountInsights();
  if (insights.connected && !insights.error) {
    await logAgentEvent({
      productId,
      agentName: "InstagramPublishingAgent",
      level: "info",
      message: `Synced IG Professional Insights: ${insights.followersCount ?? 0} followers, ${insights.reach28d ?? 0} 28d reach.`,
      details: insights,
    });
  }
  return insights;
}
