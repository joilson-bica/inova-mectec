// Provisionamento local. Acesso de proprietário nunca vai para a Vercel.
import { connect } from "../server/db.mjs";
import { readFileSync } from "node:fs";
import pg from "pg";
const root = new URL(process.env.IMPORT_DATABASE_URL);
const app = new URL(process.env.DATABASE_URL);
const password = decodeURIComponent(app.password);
if (
  !/^central_runtime(\.[a-z0-9]+)?$/.test(app.username) ||
  password.length < 32 ||
  password === decodeURIComponent(root.password) ||
  root.hostname !== app.hostname ||
  root.pathname !== app.pathname ||
  root.username.split(".").at(-1) !== app.username.split(".").at(-1)
)
  throw Error(
    "Use as duas URLs do mesmo pooler com senha exclusiva de 32+ caracteres para central_runtime.",
  );
const pool = connect(root.href);
try {
  const existing = await pool.query(
    "select 1 from pg_roles where rolname='central_runtime'",
  );
  if (existing.rowCount)
    throw Error(
      "Papel existente. Para reaplicar a estrutura sem trocar a senha, revise e rode supabase/01.sql diretamente.",
    );
  await pool.query(readFileSync("supabase/01.sql", "utf8"));
  await pool.query(
    "ALTER ROLE central_runtime PASSWORD " + pg.escapeLiteral(password),
  );
  console.log(
    "Estrutura criada. Confira com scripts/check.mjs após importar os PDFs.",
  );
} finally {
  await pool.end();
}
