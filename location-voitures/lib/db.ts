import pg from "pg";

pg.types.setTypeParser(1082, (v) => v); // les dates restent au format AAAA-MM-JJ
pg.types.setTypeParser(20, Number);

const g = globalThis as unknown as { pool?: pg.Pool };
export function pool(): pg.Pool {
  if (!g.pool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL n'est pas définie");
    g.pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
    g.pool.on("error", (e) => console.error("Base de données :", e.message));
  }
  return g.pool;
}

export type Q = Pick<pg.PoolClient, "query">;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sql<T = any>(texte: string, valeurs: unknown[] = []): Promise<T[]> {
  return (await pool().query(texte, valeurs)).rows as T[];
}

export async function transaction<T>(f: (q: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const r = await f(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
