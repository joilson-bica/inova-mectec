import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { connect, transaction } from "../server/db.mjs";
import { lengths, books } from "../ui/books.mjs";
const dry = process.argv.includes("--check");
const folder = process.argv[2];
if (
  !folder ||
  !path.isAbsolute(folder) ||
  path.resolve(folder).startsWith(process.cwd())
)
  throw Error(
    "Informe o caminho absoluto de uma pasta privada fora do projeto.",
  );
const files = readdirSync(folder).filter((f) =>
  /^([1-9]|1[012])\.pdf$/i.test(f),
);
if (!files.length) throw Error("Esperado 1.pdf a 12.pdf.");
if (
  !dry &&
  (!process.env.IMPORT_DATABASE_URL || !process.argv.includes("--apply"))
)
  throw Error("Use --check ou configure IMPORT_DATABASE_URL e use --apply.");
const pool = dry ? null : connect(process.env.IMPORT_DATABASE_URL);
const asset = (name) =>
  path
    .join(process.cwd(), "node_modules", "pdfjs-dist", name)
    .replaceAll("\\", "/") + "/";
try {
  for (const file of files) {
    const b = parseInt(file);
    const task = getDocument({
      data: new Uint8Array(readFileSync(path.join(folder, file))),
      cMapUrl: asset("cmaps"),
      cMapPacked: true,
      standardFontDataUrl: asset("standard_fonts"),
      wasmUrl: asset("wasm"),
      verbosity: 0,
    });
    try {
      const pdf = await task.promise;
      if (pdf.numPages !== lengths[b])
        throw Error(
          file +
            " deve conter " +
            lengths[b] +
            " páginas. Encontradas " +
            pdf.numPages,
        );
      const pages = [];
      for (let p = 0; p < pdf.numPages; p++) {
        const page = await pdf.getPage(p + 1),
          base = page.getViewport({ scale: 1 }),
          viewport = page.getViewport({
            scale: Math.min(1400 / base.width, 2800 / base.height),
          });
        const canvas = createCanvas(
          Math.round(viewport.width),
          Math.round(viewport.height),
        );
        await page.render({
          canvas,
          canvasContext: canvas.getContext("2d"),
          viewport,
        }).promise;
        const image = await canvas.encode("webp", 82);
        if (image.length > 2400000)
          throw Error("Página muito grande: " + (p + 1));
        pages.push([
          b,
          p,
          image,
          JSON.stringify(await links(pdf, page, viewport, b, pdf.numPages)),
        ]);
        page.cleanup();
      }
      if (pool)
        await transaction(pool, async (c) => {
          await c.query("delete from central.pages where book=$1", [b]);
          for (const row of pages)
            await c.query(
              "insert into central.pages(book,page,image,links) values($1,$2,$3,$4)",
              row,
            );
        });
      console.log(
        dry ? "Conferido" : "Importado",
        file,
        books[b],
        pages.length,
      );
    } finally {
      await task.destroy();
    }
  }
} finally {
  await pool?.end();
}
/** Áreas clicáveis do PDF, em porcentagem da página: [x, y, largura, altura, destino]. */
async function links(pdf, page, viewport, b, total) {
  const out = [];
  for (const a of await page.getAnnotations()) {
    if (a.subtype !== "Link") continue;
    let to = /^https:/i.test(a.url || "") ? a.url : null;
    if (!to && a.dest) {
      const dest =
        typeof a.dest === "string" ? await pdf.getDestination(a.dest) : a.dest;
      const n =
        dest &&
        (typeof dest[0] === "number"
          ? dest[0]
          : await pdf.getPageIndex(dest[0]).catch(() => -1));
      if (n >= 0 && n < total) to = [b, n];
    }
    if (!to) continue;
    const [x1, y1] = viewport.convertToViewportPoint(a.rect[0], a.rect[1]),
      [x2, y2] = viewport.convertToViewportPoint(a.rect[2], a.rect[3]);
    out.push(
      [
        (Math.min(x1, x2) / viewport.width) * 100,
        (Math.min(y1, y2) / viewport.height) * 100,
        (Math.abs(x2 - x1) / viewport.width) * 100,
        (Math.abs(y2 - y1) / viewport.height) * 100,
      ]
        .map((n) => Number(n.toFixed(2)))
        .concat([to]),
    );
  }
  return out;
}
