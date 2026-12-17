import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db/seed";
import { logAgentEvent } from "@/lib/db/repositories";
import { exchangeMetaCodeAndSave } from "@/lib/integrations/meta-oauth";

export async function GET(req: NextRequest) {
  await ensureSeeded();
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get("meta_oauth_state")?.value;
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${baseUrl}/?tab=integrations&oauth=meta_error`);
  }

  try {
    const result = await exchangeMetaCodeAndSave(code);
    await logAgentEvent({
      agentName: "MetaOAuth",
      level: "success",
      message: `Connected Meta OAuth (IG: ${result.igUsername || "none"}, Ad Account: ${result.adAccountName || "none"}).`,
    });
    const res = NextResponse.redirect(`${baseUrl}/?tab=integrations&oauth=meta_success`);
    res.cookies.delete("meta_oauth_state");
    return res;
  } catch (err) {
    await logAgentEvent({
      agentName: "MetaOAuth",
      level: "error",
      message: err instanceof Error ? err.message : "Meta OAuth callback error",
    });
    return NextResponse.redirect(`${baseUrl}/?tab=integrations&oauth=meta_error`);
  }
}
