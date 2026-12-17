import crypto from "node:crypto";
import { getConnection, upsertConnection } from "./credentials";

const CANVA_API_BASE = "https://api.canva.com/rest/v1";

export function generateCanvaPkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(48).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function buildCanvaOAuthUrl(params: { state: string; codeChallenge: string }): string | null {
  const clientId = process.env.CANVA_CLIENT_ID;
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  if (!clientId) return null;

  const url = new URL("https://www.canva.com/api/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${baseUrl}/api/oauth/canva/callback`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set(
    "scope",
    "design:content:read design:content:write design:meta:read asset:read asset:write profile:read"
  );
  url.searchParams.set("state", params.state);
  return url.toString();
}

export async function exchangeCanvaCodeAndSave(params: {
  code: string;
  codeVerifier: string;
}): Promise<{ displayName: string }> {
  const clientId = process.env.CANVA_CLIENT_ID;
  const clientSecret = process.env.CANVA_CLIENT_SECRET;
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  if (!clientId || !clientSecret) {
    throw new Error("CANVA_CLIENT_ID and CANVA_CLIENT_SECRET must be configured.");
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    code_verifier: params.codeVerifier,
    redirect_uri: `${baseUrl}/api/oauth/canva/callback`,
  });

  const tokenRes = await fetch(`${CANVA_API_BASE}/oauth/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${basic}`,
    },
    body: body.toString(),
  });
  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
  };
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || "Canva OAuth token exchange failed.");
  }

  let displayName = "Canva Account";
  let accountId = "canva_user";
  try {
    const meRes = await fetch(`${CANVA_API_BASE}/users/me/profile`, {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (meRes.ok) {
      const meJson = (await meRes.json()) as { profile?: { display_name?: string } };
      if (meJson.profile?.display_name) displayName = meJson.profile.display_name;
    }
  } catch {
    // Non-fatal
  }

  await upsertConnection({
    provider: "canva",
    status: "connected",
    accountName: displayName,
    accountId,
    scopes: ["design:content:read", "design:content:write", "asset:write"],
    credentials: {
      accessToken: tokenJson.access_token,
      refreshToken: tokenJson.refresh_token || "",
    },
    expiresAt: tokenJson.expires_in
      ? new Date(Date.now() + tokenJson.expires_in * 1000).toISOString()
      : null,
  });

  return { displayName };
}

/**
 * Creates a real Canva design via official Canva Connect REST API when connected.
 */
export async function createCanvaDesignIfConnected(params: {
  title: string;
  width: number;
  height: number;
}): Promise<{ designId: string; editUrl: string } | null> {
  const conn = await getConnection("canva");
  const accessToken = conn?.credentials.accessToken || process.env.CANVA_ACCESS_TOKEN;
  if (!accessToken) return null;

  try {
    const res = await fetch(`${CANVA_API_BASE}/designs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        design_type: {
          type: "custom",
          width: params.width,
          height: params.height,
        },
        title: params.title,
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      design?: { id?: string; urls?: { edit_url?: string } };
    };
    if (!json.design?.id || !json.design?.urls?.edit_url) return null;
    return {
      designId: json.design.id,
      editUrl: json.design.urls.edit_url,
    };
  } catch {
    return null;
  }
}
