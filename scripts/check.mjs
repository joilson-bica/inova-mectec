import { connect, transaction } from "../server/db.mjs";
import { books, lengths } from "../ui/books.mjs";
const pool = connect(process.env.DATABASE_URL);
try {
  await transaction(pool, async (c) => {
    const {
      rows: [r],
    } = await c.query(
      "select current_user as role,has_table_privilege(current_user,'central.pages','INSERT') as can_write",
    );
    if (r.role !== "central_runtime" || r.can_write)
      throw Error("Use a credencial restrita central_runtime.");
    const { rows } = await c.query(
      "select book,count(*) as n,min(page) as start,max(page) as last from central.pages group by book",
    );
    for (let i = 1; i <= 12; i++) {
      const row = rows.find((x) => x.book === i);
      const valid =
        +row?.n === lengths[i] &&
        row.start === 0 &&
        row.last === lengths[i] - 1;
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
  });
} finally {
  await pool.end();
}
