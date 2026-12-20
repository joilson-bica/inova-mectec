// Roda a Central no computador, sem Supabase e sem Vercel: `npm start`.
// Banco PGlite salvo em .central-local, administrador simulado e páginas de exemplo.
// Só para teste local: o servidor escuta apenas neste computador (127.0.0.1).
import http from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { context } from "esbuild";
import { PGlite } from "@electric-sql/pglite";
import { createCanvas } from "@napi-rs/canvas";
import { service } from "../server/service.mjs";
import { local } from "../server/db.mjs";
import { books, lengths } from "../ui/books.mjs";

const porta = Number(process.env.PORT || process.argv[2] || 3000);
const raiz = process.cwd(), dist = path.join(raiz, "dist");
const ADMIN = { email: "admin@central.local", token: "local-admin" };
const WHATSAPP = "5500000000000"; // número fictício: o botão só abre o WhatsApp para conferência.

// Interface: mesmo build da Vercel, refeito a cada alteração em ui/.
const ui = await context({
  entryPoints: ["ui/index.tsx"], outfile: "dist/app.js", bundle: true, jsx: "automatic",
  define: { "process.env.NODE_ENV": '"development"' }, sourcemap: true, logLevel: "warning",
});
await ui.rebuild();
await ui.watch();

// Banco local com a mesma estrutura do Supabase (supabase/01.sql).
const db = new PGlite(path.join(raiz, ".central-local"));
await db.exec(readFileSync("supabase/01.sql", "utf8"));
const { rows: [{ n }] } = await db.query("select count(*)::int as n from central.pages");
if (!n) {
  console.log("Criando páginas de exemplo dos manuais…");
  for (let b = 1; b <= 12; b++)
    for (let p = 0; p < lengths[b]; p++)
      await db.query("insert into central.pages(book,page,image) values($1,$2,$3)", [b, p, exemplo(b, p)]);
}

function exemplo(b, p) {
  const c = createCanvas(840, 1188), x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, 840, 1188);
  x.fillStyle = "#8f3d0e"; x.font = "24px sans-serif"; x.fillText("Página de exemplo, ambiente local", 70, 110);
  x.fillStyle = "#17191d"; x.font = "bold 44px sans-serif"; x.fillText(books[b], 70, 190);
  x.font = "32px sans-serif"; x.fillText("Página " + (p + 1) + " de " + lengths[b], 70, 250);
  return c.toBuffer("image/webp");
}

// Mesmo contrato de api/central.js, com o login do Supabase trocado por um administrador local.
async function api(req, corpo) {
  const origem = "http://" + req.headers.host;
  if (req.headers.origin !== origem || req.headers["x-central"] !== "1") return [403, { error: "Origem inválida." }];
  let input;
  try { input = JSON.parse(corpo); } catch { return [400, { error: "Pedido inválido." }]; }
  if (!input || typeof input.op !== "string" || corpo.length > 4096) return [400, { error: "Pedido inválido." }];
  const cookie = (nome) => req.headers.cookie?.split(/; */).find((s) => s.startsWith("__Host-" + nome + "="))?.slice(8 + nome.length) || "";
  const ctx = { admin: false, origin: origem, whatsapp: WHATSAPP, token: cookie("visitor"), ip: "local" };
  const rodar = () => db.transaction((c) => service(local(c), input, ctx));
  const extra = [];
  if (input.op === "login") {
    const limite = await rodar();
    if (limite.status !== 200) return [limite.status, { error: limite.data.error }];
    extra.push(definir("admin", ADMIN.token, 3600));
    return [200, { ok: true }, extra];
  }
  if (req.headers["x-visitor"] === "0") {
    if (input.op === "logout") return [200, { ok: true }, [definir("admin", "", 0)]];
    if (cookie("admin") !== ADMIN.token) return [401, { error: "Entre novamente." }];
    ctx.admin = true; ctx.adminEmail = ADMIN.email;
  }
  const out = await rodar();
  if (out.session !== undefined) extra.push(definir("visitor", out.session, out.session ? 2678400 : 0));
  return [out.status, out.data, extra];
}
const definir = (nome, valor, idade) => "__Host-" + nome + "=" + valor + "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=" + idade;

const tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".map": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2" };
const pagina = '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>INOVA + MECTEC | Central de manuais (local)</title><link rel="stylesheet" href="/app.css"><div id="app"></div><script src="/app.js" defer></script></html>';

http.createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  const url = new URL(req.url, "http://local");
  try {
    if (url.pathname === "/api/central") {
      if (req.method !== "POST") { res.writeHead(403); return res.end(); }
      let corpo = "";
      for await (const parte of req) { corpo += parte; if (corpo.length > 8192) break; }
      const [status, dados, cookies = []] = await api(req, corpo);
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "private, no-store", ...(cookies.length && { "Set-Cookie": cookies }) });
      return res.end(JSON.stringify(dados));
    }
    for (const base of [dist, path.join(raiz, "assets")]) {
      const arquivo = path.join(base, url.pathname);
      if (url.pathname !== "/" && arquivo.startsWith(base + path.sep) && existsSync(arquivo) && statSync(arquivo).isFile()) {
        res.writeHead(200, { "Content-Type": tipos[path.extname(arquivo)] || "application/octet-stream", "Cache-Control": "no-cache" });
        return res.end(readFileSync(arquivo));
      }
    }
    if (path.extname(url.pathname)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": tipos[".html"] });
    res.end(pagina);
  } catch (e) {
    console.error(e);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Erro no servidor local: " + e.message }));
  }
}).listen(porta, "127.0.0.1", () => {
  const e = "http://localhost:" + porta;
  console.log(`
Central rodando em ${e}
  Visitante:      ${e}/?modo=visitante
  Administrador:  ${e}/?modo=admin  (qualquer e-mail e senha entram neste ambiente local)
Os dados ficam em .central-local. Para recomeçar do zero, pare com Ctrl+C e apague essa pasta.
`);
}).on("error", (e) => {
  console.error(e.code === "EADDRINUSE" ? `A porta ${porta} já está em uso. Use outra: npm start -- 3001` : e);
  process.exit(1);
});
