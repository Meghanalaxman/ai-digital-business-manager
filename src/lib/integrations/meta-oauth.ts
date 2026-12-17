import { getConnection, upsertConnection } from "./credentials";

const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v22.0";

export const META_SCOPES = [
  "instagram_basic",
  "instagram_content_publish",
  "instagram_manage_insights",
  "pages_show_list",
  "pages_read_engagement",
  "ads_management",
  "ads_read",
  "business_management",
];

export function buildMetaOAuthUrl(state: string): string | null {
  const appId = process.env.META_APP_ID;
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  if (!appId) return null;

  const url = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", `${baseUrl}/api/oauth/meta/callback`);
  url.searchParams.set("scope", META_SCOPES.join(","));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeMetaCodeAndSave(code: string): Promise<{
  igAccountId: string | null;
  igUsername: string | null;
  adAccountId: string | null;
  adAccountName: string | null;
}> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  if (!appId || !appSecret) {
    throw new Error("META_APP_ID and META_APP_SECRET must be configured.");
  }

  // 1. Exchange authorization code for short-lived user access token
  const tokenUrl = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`);
  tokenUrl.searchParams.set("client_id", appId);
  tokenUrl.searchParams.set("client_secret", appSecret);
  tokenUrl.searchParams.set("redirect_uri", `${baseUrl}/api/oauth/meta/callback`);
  tokenUrl.searchParams.set("code", code);

  const tokenRes = await fetch(tokenUrl.toString());
  const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: { message: string } };
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error?.message || "Failed to exchange Meta OAuth code.");
  }

  // 2. Exchange for 60-day long-lived token
  const longUrl = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`);
  longUrl.searchParams.set("grant_type", "fb_exchange_token");
  longUrl.searchParams.set("client_id", appId);
  longUrl.searchParams.set("client_secret", appSecret);
  longUrl.searchParams.set("fb_exchange_token", tokenJson.access_token);

  const longRes = await fetch(longUrl.toString());
  const longJson = (await longRes.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  const accessToken = longJson.access_token || tokenJson.access_token;
  const expiresAt = longJson.expires_in
    ? new Date(Date.now() + longJson.expires_in * 1000).toISOString()
    : null;

  // 3. Discover connected Facebook Pages & linked Instagram Professional Account
  const pagesRes = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,followers_count}&access_token=${encodeURIComponent(accessToken)}`
  );
  const pagesJson = (await pagesRes.json()) as {
    data?: Array<{
      id: string;
      name: string;
      access_token?: string;
      instagram_business_account?: { id: string; username?: string; followers_count?: number };
    }>;
  };
  const linkedPage = pagesJson.data?.find((p) => p.instagram_business_account?.id);
  const igAccount = linkedPage?.instagram_business_account ?? null;

  if (igAccount) {
    await upsertConnection({
      provider: "meta_instagram",
      status: "connected",
      accountName: igAccount.username ? `@${igAccount.username}` : linkedPage?.name || "Instagram Professional",
      accountId: igAccount.id,
      scopes: META_SCOPES,
      credentials: {
        accessToken,
        pageId: linkedPage?.id || "",
        pageAccessToken: linkedPage?.access_token || accessToken,
        igUserId: igAccount.id,
      },
      metadata: {
        pageName: linkedPage?.name,
        followersCount: igAccount.followers_count ?? null,
      },
      expiresAt,
    });
  }

  // 4. Discover Meta Ad Accounts
  const adAccRes = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/me/adaccounts?fields=id,account_id,name,currency,account_status&access_token=${encodeURIComponent(accessToken)}`
  );
  const adAccJson = (await adAccRes.json()) as {
    data?: Array<{ id: string; account_id: string; name: string; currency: string; account_status: number }>;
  };
  const adAccount = adAccJson.data?.[0] ?? null;

  if (adAccount) {
    await upsertConnection({
      provider: "meta_ads",
      status: "connected",
      accountName: adAccount.name || adAccount.id,
      accountId: adAccount.account_id || adAccount.id.replace("act_", ""),
      scopes: META_SCOPES,
      credentials: {
        accessToken,
        adAccountId: adAccount.id.startsWith("act_") ? adAccount.id : `act_${adAccount.id}`,
      },
      metadata: {
        currency: adAccount.currency,
        accountStatus: adAccount.account_status,
      },
      expiresAt,
    });
  }

  return {
    igAccountId: igAccount?.id ?? null,
    igUsername: igAccount?.username ?? null,
    adAccountId: adAccount?.id ?? null,
    adAccountName: adAccount?.name ?? null,
  };
}

export async function getInstagramCredentials(): Promise<{
  accessToken: string;
  igUserId: string;
} | null> {
  const conn = await getConnection("meta_instagram");
  const accessToken = conn?.credentials.accessToken || process.env.META_ACCESS_TOKEN;
  const igUserId = conn?.credentials.igUserId || conn?.accountId || process.env.META_IG_USER_ID;
  if (!accessToken || !igUserId) return null;
  return { accessToken, igUserId };
}

/**
 * Publishes an approved Instagram post (single image, carousel, or reel) via Official Instagram Graph API.
 */
export async function publishToInstagramGraphApi(params: {
  format: "instagram_post" | "instagram_carousel" | "instagram_reel" | "story_sequence";
  caption: string;
  imageUrls: string[];
  videoUrl?: string | null;
}): Promise<{ igMediaId: string; permalink: string | null }> {
  const creds = await getInstagramCredentials();
  if (!creds) {
    throw new Error(
      "Instagram Professional account is not connected via official Meta OAuth. Connect Meta in Integrations before live publishing."
    );
  }

  const baseEndpoint = `https://graph.facebook.com/${GRAPH_VERSION}/${creds.igUserId}`;

  let creationId: string;

  if (params.format === "instagram_carousel" && params.imageUrls.length >= 2) {
    const childIds: string[] = [];
    for (const url of params.imageUrls.slice(0, 10)) {
      const childRes = await fetch(`${baseEndpoint}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: url,
          is_carousel_item: true,
          access_token: creds.accessToken,
        }),
      });
      const childJson = (await childRes.json()) as { id?: string; error?: { message: string } };
      if (!childRes.ok || !childJson.id) {
        throw new Error(childJson.error?.message || "Failed to create Instagram carousel item container.");
      }
      childIds.push(childJson.id);
    }

    const parentRes = await fetch(`${baseEndpoint}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        media_type: "CAROUSEL",
        children: childIds.join(","),
        caption: params.caption,
        access_token: creds.accessToken,
      }),
    });
    const parentJson = (await parentRes.json()) as { id?: string; error?: { message: string } };
    if (!parentRes.ok || !parentJson.id) {
      throw new Error(parentJson.error?.message || "Failed to create Instagram carousel container.");
    }
    creationId = parentJson.id;
  } else if (params.format === "instagram_reel" && params.videoUrl) {
    const reelRes = await fetch(`${baseEndpoint}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        media_type: "REELS",
        video_url: params.videoUrl,
        caption: params.caption,
        share_to_feed: true,
        access_token: creds.accessToken,
      }),
    });
    const reelJson = (await reelRes.json()) as { id?: string; error?: { message: string } };
    if (!reelRes.ok || !reelJson.id) {
      throw new Error(reelJson.error?.message || "Failed to create Instagram Reel container.");
    }
    creationId = reelJson.id;
  } else {
    const imageUrl = params.imageUrls[0];
    if (!imageUrl) {
      throw new Error("At least one publicly accessible image URL is required for Instagram publishing.");
    }
    const mediaRes = await fetch(`${baseEndpoint}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image_url: imageUrl,
        caption: params.caption,
        ...(params.format === "story_sequence" ? { media_type: "STORIES" } : {}),
        access_token: creds.accessToken,
      }),
    });
    const mediaJson = (await mediaRes.json()) as { id?: string; error?: { message: string } };
    if (!mediaRes.ok || !mediaJson.id) {
      throw new Error(mediaJson.error?.message || "Failed to create Instagram media container.");
    }
    creationId = mediaJson.id;
  }

  // Publish the container
  const pubRes = await fetch(`${baseEndpoint}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      creation_id: creationId,
      access_token: creds.accessToken,
    }),
  });
  const pubJson = (await pubRes.json()) as { id?: string; error?: { message: string } };
  if (!pubRes.ok || !pubJson.id) {
    throw new Error(pubJson.error?.message || "Failed to publish Instagram media container.");
  }

  // Fetch permalink
  let permalink: string | null = null;
  try {
    const metaRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${pubJson.id}?fields=permalink&access_token=${encodeURIComponent(creds.accessToken)}`
    );
    if (metaRes.ok) {
      const metaJson = (await metaRes.json()) as { permalink?: string };
      permalink = metaJson.permalink ?? null;
    }
  } catch {
    // Non-fatal
  }

  return { igMediaId: pubJson.id, permalink };
}

export async function fetchInstagramAccountInsights(): Promise<{
  connected: boolean;
  followersCount?: number;
  reach28d?: number;
  impressions28d?: number;
  profileViews28d?: number;
  error?: string;
}> {
  const creds = await getInstagramCredentials();
  if (!creds) {
    return { connected: false };
  }

  try {
    const profileRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${creds.igUserId}?fields=username,followers_count,media_count&access_token=${encodeURIComponent(creds.accessToken)}`
    );
    const profileJson = (await profileRes.json()) as { followers_count?: number; error?: { message: string } };
    if (!profileRes.ok) {
      return { connected: true, error: profileJson.error?.message || "Unable to fetch IG profile" };
    }

    const insightsRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${creds.igUserId}/insights?metric=reach,impressions,profile_views&period=days_28&access_token=${encodeURIComponent(creds.accessToken)}`
    );
    const insightsJson = (await insightsRes.json()) as {
      data?: Array<{ name: string; values?: Array<{ value: number }> }>;
    };

    const getVal = (name: string) =>
      insightsJson.data?.find((m) => m.name === name)?.values?.[0]?.value ?? 0;

    return {
      connected: true,
      followersCount: profileJson.followers_count ?? 0,
      reach28d: getVal("reach"),
      impressions28d: getVal("impressions"),
      profileViews28d: getVal("profile_views"),
    };
  } catch (err) {
    return { connected: true, error: err instanceof Error ? err.message : "Insights fetch failed" };
  }
}
