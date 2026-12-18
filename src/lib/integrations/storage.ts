import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getDb } from "@/lib/db";
import { getConnection } from "./credentials";

export interface StoredAssetResult {
  provider: string;
  storageKey: string;
  publicUrl: string;
}

function getLocalStorageRoot(): string {
  return path.resolve(process.cwd(), "storage", "assets");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

/**
 * Uploads an asset buffer to S3 / Cloudflare R2 / Supabase S3 via AWS SigV4 when configured,
 * or persists to local object storage served at /api/assets/<storageKey>.
 */
export async function uploadAssetToStorage(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<StoredAssetResult> {
  const s3Conn = await getConnection("storage_s3");
  const bucket = s3Conn?.credentials.bucket || process.env.S3_BUCKET;
  const accessKeyId = s3Conn?.credentials.accessKeyId || process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = s3Conn?.credentials.secretAccessKey || process.env.S3_SECRET_ACCESS_KEY;
  const endpoint = s3Conn?.credentials.endpoint || process.env.S3_ENDPOINT;
  const region = s3Conn?.credentials.region || process.env.S3_REGION || "auto";
  const publicBase = s3Conn?.credentials.publicBaseUrl || process.env.S3_PUBLIC_BASE_URL;

  const cleanKey = params.key.replace(/^\/+/, "");

  if (bucket && accessKeyId && secretAccessKey && endpoint) {
    try {
      const targetUrl = new URL(`${endpoint.replace(/\/+$/, "")}/${bucket}/${cleanKey}`);
      const now = new Date();
      const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
      const dateStamp = amzDate.slice(0, 8);
      const payloadHash = sha256Hex(params.body);

      const canonicalHeaders =
        `content-type:${params.contentType}\n` +
        `host:${targetUrl.host}\n` +
        `x-amz-content-sha256:${payloadHash}\n` +
        `x-amz-date:${amzDate}\n`;
      const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
      const canonicalRequest = [
        "PUT",
        targetUrl.pathname,
        "",
        canonicalHeaders,
        signedHeaders,
        payloadHash,
      ].join("\n");

      const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
      const stringToSign = [
        "AWS4-HMAC-SHA256",
        amzDate,
        credentialScope,
        sha256Hex(canonicalRequest),
      ].join("\n");

      const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
      const kRegion = hmac(kDate, region);
      const kService = hmac(kRegion, "s3");
      const kSigning = hmac(kService, "aws4_request");
      const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

      const authHeader =
        `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
        `SignedHeaders=${signedHeaders}, Signature=${signature}`;

      const res = await fetch(targetUrl.toString(), {
        method: "PUT",
        headers: {
          "Content-Type": params.contentType,
          "x-amz-content-sha256": payloadHash,
          "x-amz-date": amzDate,
          Authorization: authHeader,
        },
        body: new Uint8Array(params.body),
      });

      if (res.ok) {
        const publicUrl = publicBase
          ? `${publicBase.replace(/\/+$/, "")}/${cleanKey}`
          : targetUrl.toString();
        return {
          provider: "s3_cloud",
          storageKey: cleanKey,
          publicUrl,
        };
      }
    } catch {
      // Fallback safely to local persistent storage
    }
  }

  const fullPath = path.join(getLocalStorageRoot(), cleanKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, params.body);

  // Persist into Postgres/SQLite asset_blobs so cloud containers never 404 across restarts
  try {
    const db = await getDb();
    await db.execute(
      `INSERT INTO asset_blobs (storage_key, mime_type, data_base64, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (storage_key) DO UPDATE SET mime_type = EXCLUDED.mime_type, data_base64 = EXCLUDED.data_base64`,
      [cleanKey, params.contentType, params.body.toString("base64"), new Date().toISOString()]
    );
  } catch {
    // Non-fatal fallback
  }

  return {
    provider: "persistent_object_storage",
    storageKey: cleanKey,
    publicUrl: `/api/assets/${cleanKey}`,
  };
}

export async function readLocalAsset(storageKey: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const safeRel = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
  const cleanKey = safeRel.replace(/\\/g, "/");
  const fullPath = path.join(getLocalStorageRoot(), safeRel);
  if (!fullPath.startsWith(getLocalStorageRoot())) {
    return null;
  }
  try {
    const buffer = await fs.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const mimeType =
      ext === ".png"
        ? "image/png"
        : ext === ".jpg" || ext === ".jpeg"
          ? "image/jpeg"
          : ext === ".svg"
            ? "image/svg+xml"
            : ext === ".mp4"
              ? "video/mp4"
              : "application/octet-stream";
    return { buffer, mimeType };
  } catch {
    try {
      const db = await getDb();
      const row = await db.get<{ mime_type: string; data_base64: string }>(
        "SELECT mime_type, data_base64 FROM asset_blobs WHERE storage_key = ?",
        [cleanKey]
      );
      if (row?.data_base64) {
        return {
          buffer: Buffer.from(row.data_base64, "base64"),
          mimeType: row.mime_type || "application/octet-stream",
        };
      }
    } catch {
      // Not found in DB
    }
    return null;
  }
}
