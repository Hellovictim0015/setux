import mysql from 'mysql2/promise';

type Global = typeof globalThis & { __gobPool?: mysql.Pool };
const g = globalThis as Global;

export function getPool(): mysql.Pool {
  if (!g.__gobPool) {
    g.__gobPool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      connectionLimit: 10,
      decimalNumbers: true,
      charset: 'utf8mb4',
      timezone: 'Z',
      // MySQL 8 (caching_sha2_password) needs this on a non-TLS local connection after the server's auth cache resets
      allowPublicKeyRetrieval: true,
    });
  }
  return g.__gobPool;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export async function query<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await getPool().query(sql, params);
  return rows as T[];
}

export async function queryOne<T = Row>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function execute(sql: string, params: unknown[] = []): Promise<mysql.ResultSetHeader> {
  const [res] = await getPool().query(sql, params);
  return res as mysql.ResultSetHeader;
}
