import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";
import { SCHEMA_STATEMENTS } from "./schema";

export type DbDialect = "sqlite" | "postgres";

export interface DbClient {
  dialect: DbDialect;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  close(): Promise<void>;
}

function toPgPlaceholders(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => {
    index += 1;
    return `$${index}`;
  });
}

function normalizeSqlitePath(rawUrl: string | undefined): string {
  if (!rawUrl || rawUrl.trim() === "") {
    return path.join(process.cwd(), "data", "bookpilot.db");
  }
  if (rawUrl === ":memory:") return ":memory:";
  if (rawUrl.startsWith("file:")) {
    const rel = rawUrl.slice("file:".length);
    return path.isAbsolute(rel) ? rel : path.resolve(process.cwd(), rel);
  }
  return path.isAbsolute(rawUrl) ? rawUrl : path.resolve(process.cwd(), rawUrl);
}

function sanitizeSqliteParams(
  params: unknown[]
): (string | number | null | Uint8Array)[] {
  return params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === "string" || typeof p === "number") return p;
    if (typeof p === "boolean") return p ? 1 : 0;
    if (p instanceof Uint8Array) return p;
    return JSON.stringify(p);
  });
}

class SqliteClient implements DbClient {
  readonly dialect: DbDialect = "sqlite";
  private db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
  }

  async initSchema(): Promise<void> {
    for (const stmt of SCHEMA_STATEMENTS) {
      this.db.exec(stmt);
    }
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    const rows = stmt.all(...sanitizeSqliteParams(params)) as Record<string, unknown>[];
    return rows.map((r) => ({ ...r }) as T);
  }

  async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const stmt = this.db.prepare(sql);
    const row = stmt.get(...sanitizeSqliteParams(params)) as Record<string, unknown> | undefined;
    return row ? ({ ...row } as T) : null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
    const stmt = this.db.prepare(sql);
    const info = stmt.run(...sanitizeSqliteParams(params)) as { changes: number | bigint };
    return { changes: Number(info.changes ?? 0) };
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

class PostgresClient implements DbClient {
  readonly dialect: DbDialect = "postgres";
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      max: 10,
      ssl: connectionString.includes("localhost") || connectionString.includes("127.0.0.1")
        ? undefined
        : { rejectUnauthorized: false },
    });
  }

  async initSchema(): Promise<void> {
    for (const stmt of SCHEMA_STATEMENTS) {
      await this.pool.query(stmt);
    }
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const res = await this.pool.query(toPgPlaceholders(sql), sanitizeSqliteParams(params));
    return res.rows as T[];
  }

  async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const res = await this.pool.query(toPgPlaceholders(sql), sanitizeSqliteParams(params));
    return (res.rows[0] as T | undefined) ?? null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
    const res = await this.pool.query(toPgPlaceholders(sql), sanitizeSqliteParams(params));
    return { changes: res.rowCount ?? 0 };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

let cachedClient: DbClient | null = null;
let cachedUrl: string | undefined;
let initPromise: Promise<DbClient> | null = null;

export async function getDb(): Promise<DbClient> {
  const url = process.env.DATABASE_URL;
  if (cachedClient && cachedUrl === url) {
    return cachedClient;
  }
  if (initPromise && cachedUrl === url) {
    return initPromise;
  }

  cachedUrl = url;
  initPromise = (async () => {
    if (cachedClient) {
      await cachedClient.close();
      cachedClient = null;
    }

    if (url && (url.startsWith("postgres://") || url.startsWith("postgresql://"))) {
      const pg = new PostgresClient(url);
      await pg.initSchema();
      cachedClient = pg;
      return pg;
    }

    const sqlitePath = normalizeSqlitePath(url);
    const sqlite = new SqliteClient(sqlitePath);
    await sqlite.initSchema();
    cachedClient = sqlite;
    return sqlite;
  })();

  return initPromise;
}

export async function resetDbConnectionForTests(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close();
  }
  cachedClient = null;
  cachedUrl = undefined;
  initPromise = null;
}
