import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db/seed";
import { logAgentEvent } from "@/lib/db/repositories";
import { exchangeCanvaCodeAndSave } from "@/lib/integrations/canva";

export async function GET(req: NextRequest) {
  await ensureSeeded();
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get("canva_oauth_state")?.value;
  const codeVerifier = req.cookies.get("canva_code_verifier")?.value;
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";

  if (!code || !state || !expectedState || state !== expectedState || !codeVerifier) {
    return NextResponse.redirect(`${baseUrl}/?tab=integrations&oauth=canva_error`);
  }

  try {
    const result = await exchangeCanvaCodeAndSave({ code, codeVerifier });
    await logAgentEvent({
      agentName: "CanvaOAuth",
      level: "success",
      message: `Connected Canva Connect (${result.displayName}).`,
    });
    const res = NextResponse.redirect(`${baseUrl}/?tab=integrations&oauth=canva_success`);
    res.cookies.delete("canva_oauth_state");
    res.cookies.delete("canva_code_verifier");
    return res;
  } catch (err) {
    await logAgentEvent({
      agentName: "CanvaOAuth",
      level: "error",
      message: err instanceof Error ? err.message : "Canva OAuth callback error",
    });
    return NextResponse.redirect(`${baseUrl}/?tab=integrations&oauth=canva_error`);
  }
}
