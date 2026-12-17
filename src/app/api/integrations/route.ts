import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureSeeded } from "@/lib/db/seed";
import { logAgentEvent } from "@/lib/db/repositories";
import {
  disconnectConnection,
  IntegrationProvider,
  listConnectionsSafe,
  upsertConnection,
} from "@/lib/integrations/credentials";

const saveSchema = z.object({
  provider: z.enum([
    "meta_instagram",
    "meta_ads",
    "canva",
    "gemini",
    "openai",
    "storage_s3",
    "email_resend",
    "telegram",
  ]),
  accountName: z.string().min(1),
  accountId: z.string().optional().default(""),
  credentials: z.record(z.string()),
});

export async function GET() {
  await ensureSeeded();
  const connections = await listConnectionsSafe();
  return NextResponse.json({ connections });
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = saveSchema.parse(await req.json());
    await upsertConnection({
      provider: body.provider,
      status: "connected",
      accountName: body.accountName,
      accountId: body.accountId || body.provider,
      credentials: body.credentials,
    });
    await logAgentEvent({
      agentName: "Integrations",
      level: "success",
      message: `Connected ${body.provider} (${body.accountName}) with encrypted credentials.`,
    });
    const connections = await listConnectionsSafe();
    return NextResponse.json({ connections });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save integration" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  await ensureSeeded();
  const provider = req.nextUrl.searchParams.get("provider") as IntegrationProvider | null;
  if (!provider) {
    return NextResponse.json({ error: "provider query param required" }, { status: 400 });
  }
  await disconnectConnection(provider);
  const connections = await listConnectionsSafe();
  return NextResponse.json({ connections });
}
