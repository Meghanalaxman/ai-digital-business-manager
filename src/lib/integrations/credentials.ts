import { decryptSecret, encryptSecret, newId } from "@/lib/crypto";
import { getDb } from "@/lib/db";

export type IntegrationProvider =
  | "meta_instagram"
  | "meta_ads"
  | "canva"
  | "gemini"
  | "openai"
  | "storage_s3"
  | "email_resend"
  | "telegram";

export interface StoredConnection {
  id: string;
  provider: IntegrationProvider;
  status: "connected" | "disconnected" | "expired" | "error";
  accountName: string;
  accountId: string;
  scopes: string[];
  credentials: Record<string, string>;
  metadata: Record<string, unknown>;
  expiresAt: string | null;
  lastSyncedAt: string | null;
  updatedAt: string;
}

export async function getConnection(provider: IntegrationProvider): Promise<StoredConnection | null> {
  const db = await getDb();
  const row = await db.get<Record<string, unknown>>(
    "SELECT * FROM integration_connections WHERE provider = ?",
    [provider]
  );
  if (!row) return null;
  const creds = decryptSecret<Record<string, string>>(
    row.credentials_encrypted_json ? String(row.credentials_encrypted_json) : null
  );
  return {
    id: String(row.id),
    provider: row.provider as IntegrationProvider,
    status: row.status as StoredConnection["status"],
    accountName: String(row.account_name ?? ""),
    accountId: String(row.account_id ?? ""),
    scopes: JSON.parse(String(row.scopes_json ?? "[]")) as string[],
    credentials: creds ?? {},
    metadata: JSON.parse(String(row.metadata_json ?? "{}")) as Record<string, unknown>,
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    lastSyncedAt: row.last_synced_at ? String(row.last_synced_at) : null,
    updatedAt: String(row.updated_at),
  };
}

export async function listConnectionsSafe(): Promise<Array<Omit<StoredConnection, "credentials"> & { envConfigured: boolean }>> {
  const db = await getDb();
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM integration_connections ORDER BY provider ASC"
  );
  return rows.map((row) => {
    const provider = row.provider as IntegrationProvider;
    const envConfigured = checkEnvConfigured(provider);
    const dbStatus = row.status as StoredConnection["status"];
    return {
      id: String(row.id),
      provider,
      status: dbStatus === "connected" ? "connected" : envConfigured ? "connected" : dbStatus,
      accountName: String(row.account_name ?? "") || (envConfigured ? "Configured via Environment" : ""),
      accountId: String(row.account_id ?? ""),
      scopes: JSON.parse(String(row.scopes_json ?? "[]")) as string[],
      metadata: JSON.parse(String(row.metadata_json ?? "{}")) as Record<string, unknown>,
      expiresAt: row.expires_at ? String(row.expires_at) : null,
      lastSyncedAt: row.last_synced_at ? String(row.last_synced_at) : null,
      updatedAt: String(row.updated_at),
      envConfigured,
    };
  });
}

function checkEnvConfigured(provider: IntegrationProvider): boolean {
  switch (provider) {
    case "gemini":
      return Boolean(process.env.GEMINI_API_KEY);
    case "openai":
      return Boolean(process.env.OPENAI_API_KEY);
    case "meta_instagram":
      return Boolean(process.env.META_ACCESS_TOKEN && process.env.META_IG_USER_ID);
    case "meta_ads":
      return Boolean(process.env.META_ACCESS_TOKEN && process.env.META_AD_ACCOUNT_ID);
    case "canva":
      return Boolean(process.env.CANVA_ACCESS_TOKEN);
    case "storage_s3":
      return Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
    case "email_resend":
      return Boolean(process.env.RESEND_API_KEY && process.env.ALERT_EMAIL_TO);
    case "telegram":
      return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
    default:
      return false;
  }
}

export async function upsertConnection(params: {
  provider: IntegrationProvider;
  status: StoredConnection["status"];
  accountName: string;
  accountId: string;
  scopes?: string[];
  credentials?: Record<string, string>;
  metadata?: Record<string, unknown>;
  expiresAt?: string | null;
}): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  const existing = await db.get<{ id: string }>(
    "SELECT id FROM integration_connections WHERE provider = ?",
    [params.provider]
  );
  const encrypted = params.credentials ? encryptSecret(params.credentials) : null;

  if (existing) {
    await db.execute(
      `UPDATE integration_connections
       SET status = ?, account_name = ?, account_id = ?, scopes_json = ?,
           credentials_encrypted_json = COALESCE(?, credentials_encrypted_json),
           metadata_json = ?, expires_at = ?, last_synced_at = ?, updated_at = ?
       WHERE provider = ?`,
      [
        params.status,
        params.accountName,
        params.accountId,
        JSON.stringify(params.scopes ?? []),
        encrypted,
        JSON.stringify(params.metadata ?? {}),
        params.expiresAt ?? null,
        now,
        now,
        params.provider,
      ]
    );
  } else {
    await db.execute(
      `INSERT INTO integration_connections
       (id, provider, status, account_name, account_id, scopes_json, credentials_encrypted_json, metadata_json, expires_at, last_synced_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId("conn"),
        params.provider,
        params.status,
        params.accountName,
        params.accountId,
        JSON.stringify(params.scopes ?? []),
        encrypted,
        JSON.stringify(params.metadata ?? {}),
        params.expiresAt ?? null,
        now,
        now,
      ]
    );
  }
}

export async function disconnectConnection(provider: IntegrationProvider): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.execute(
    `UPDATE integration_connections
     SET status = 'disconnected', account_name = '', account_id = '', scopes_json = '[]',
         credentials_encrypted_json = NULL, metadata_json = '{}', expires_at = NULL, updated_at = ?
     WHERE provider = ?`,
    [now, provider]
  );
}
