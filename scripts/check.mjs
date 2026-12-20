// Confere se os 12 livros estão completos no banco: node --env-file=.env.local scripts/check.mjs
import { supabase } from "../server/db.mjs";
import { books, lengths } from "../ui/books.mjs";
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env;
if (!url || !secret)
  throw Error("Configure SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local.");
const rows = await supabase(url, secret).q("pages");
for (let i = 1; i <= 12; i++) {
  const row = rows.find((x) => x.book === i);
  const valid =
    row?.n === lengths[i] && row.start === 0 && row.last === lengths[i] - 1;
  console.log(
    valid ? "OK" : "PENDENTE",
    i,
    books[i],
    row?.n ?? 0,
    "/",
    lengths[i],
  );
  if (!valid) process.exitCode = 1;
}
