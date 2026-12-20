import pg from "pg";
export function connect(uri) {
  const u = new URL(uri);
  if (u.search || !["postgres:", "postgresql:"].includes(u.protocol))
    throw Error("Use a URI PostgreSQL sem parâmetros.");
  return new pg.Pool({
    connectionString: uri,
    ssl: {
      rejectUnauthorized: true,
      ...(process.env.DB_CA
        ? { ca: process.env.DB_CA.replaceAll("\\n", "\n") }
        : {}),
    },
    max: 2,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 6000,
    allowExitOnIdle: true,
  });
}
export async function transaction(pool, work) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    const out = await work(c);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
