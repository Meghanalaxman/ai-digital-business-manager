import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { buildCanvaOAuthUrl, generateCanvaPkcePair } from "@/lib/integrations/canva";

export async function GET() {
  const state = crypto.randomBytes(16).toString("hex");
  const { codeVerifier, codeChallenge } = generateCanvaPkcePair();
  const authUrl = buildCanvaOAuthUrl({ state, codeChallenge });

  if (!authUrl) {
    return NextResponse.json(
      {
        error:
          "CANVA_CLIENT_ID is not configured in environment variables. Set CANVA_CLIENT_ID and CANVA_CLIENT_SECRET to launch Canva Connect OAuth.",
      },
      { status: 400 }
    );
  }

  const res = NextResponse.redirect(authUrl);
  res.cookies.set("canva_oauth_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });
  res.cookies.set("canva_code_verifier", codeVerifier, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
