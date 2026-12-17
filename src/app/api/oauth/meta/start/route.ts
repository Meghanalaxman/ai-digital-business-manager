import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { buildMetaOAuthUrl } from "@/lib/integrations/meta-oauth";

export async function GET() {
  const state = crypto.randomBytes(16).toString("hex");
  const authUrl = buildMetaOAuthUrl(state);
  if (!authUrl) {
    return NextResponse.json(
      {
        error:
          "META_APP_ID is not configured in environment variables. Set META_APP_ID and META_APP_SECRET to launch official Meta OAuth.",
      },
      { status: 400 }
    );
  }
  const res = NextResponse.redirect(authUrl);
  res.cookies.set("meta_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
