import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { service } from "../server/service.mjs";
import { extractPass, accessNotice, codeFromLink } from "../ui/notify.ts";
import { levels } from "../ui/profiles.mjs";
import { local } from "../server/db.mjs";
import handler from "../api/central.js";
const db = new PGlite();
const SECRET = "sb_secret_teste";
// Simula a API REST do Supabase: /rest/v1/rpc/central_q executa a mesma função no PGlite.
async function rpc(url, options) {
  assert.ok(url.startsWith("https://teste.supabase.co/rest/v1/rpc/central_q"));
  assert.equal(options.headers.apikey, SECRET);
  const { q, a } = JSON.parse(options.body);
  return Response.json(await local(db)(q, ...a));
}
const sql = readFileSync("supabase/01.sql", "utf8");
const admin = {
  admin: true,
  adminEmail: "test@example.org",
  token: "",
  ip: "local",
};
const guest = {
  admin: false,
  origin: "https://central.example.org",
  whatsapp: "5500000000000",
  ip: "local",
  token: "",
};
const call = (ctx, op, data = {}) =>
  db.transaction((c) => service(local(c), { op, ...data }, ctx));
test("SQL idempotente, só a chave secreta acessa o banco", async () => {
  await db.exec(
    "create role anon; create role authenticated; create role service_role",
  );
  await db.exec(sql);
  await db.exec(sql);
  await db.exec(
    "insert into central.pages(book,page,image) select i,0,decode('ff','hex') from generate_series(1,12) i",
  );
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(db.query("select public.central_q('people')"));
    await assert.rejects(db.query("select * from central.pages"));
    await db.exec("reset role");
  }
  await db.exec("set role service_role");
  assert.deepEqual(await local(db)("people"), []);
  await assert.rejects(db.query("select * from central.pages"));
  await assert.rejects(local(db)("drop table central.pages"));
  await db.exec("reset role");
  assert.equal((await call(guest, "read", { b: 1, p: 0 })).status, 403);
  assert.equal((await call(guest, "status")).data.status, "guest");
});
for (const [i, level] of levels.entries())
  test(level + " • pedido, código único, 14 opções, bloqueio", async () => {
    const phone = "1000000000" + i;
    const start = await call(guest, "whatsapp", {
      account: "t" + i + "@example.org",
      name: "Pessoa teste",
      phone,
      consent: true,
    });
    const user = { ...guest, token: start.session };
    const pending = (await call(user, "status")).data;
    assert.equal(pending.status, "pending");
    const id =
      "wa:" +
      new URL(
        new URL(pending.whatsapp).searchParams.get("text").split("\n")[1],
      ).searchParams.get("pedido");
    const grant = { id, level, days: 1 };
    assert.equal((await call(user, "approve", grant)).status, 403);
    const person = (await call(admin, "approve", grant)).data.people.find(
      (p) => p.id === id,
    );
    const target = { id, phone, expires: person.expires };
    const issue = async () =>
      (await call(admin, "prepareReturn", target)).data.pass;
    assert.equal((await call(user, "prepareReturn", target)).status, 403);
    const prev = await issue(),
      pass = await issue();
    globalThis.location = { origin: guest.origin };
    const msg = new URL(
      accessNotice(person, Date.now(), pass),
    ).searchParams.get("text");
    assert.equal(extractPass(msg), pass);
    assert.equal(extractPass(msg + "\n" + pass), "");
    // O link da mensagem já leva o código e a Central o reconhece sozinha.
    const link = msg.split("\n").find((l) => l.includes("codigo="));
    assert.equal(codeFromLink(new URL(link).search), pass);
    assert.equal(codeFromLink("?modo=visitante&codigo=xyz"), "");
    const redeem = (code) => call(guest, "redeemReturn", { code });
    assert.equal((await redeem(prev)).status, 400);
    const used = await Promise.all([redeem(pass), redeem(pass)]);
    assert.deepEqual(used.map((r) => r.status).sort(), [200, 400]);
    const restored = { ...guest, token: used.find((r) => r.session).session };
    assert.equal((await call(restored, "status")).data.level, level);
    for (let b = 1; b <= 14; b++) {
      const ok = i === 2 || (b >= 10 && b <= 12) || (i === 1 && b >= 13);
      const result = await call(restored, "read", { b, p: 0 });
      assert.equal(result.status, ok ? 200 : 403, "opção " + b);
      if (ok && b <= 12) assert.equal(result.data.image, "/w==");
    }
    const exp = await issue();
    await db.query("update central.codes set expires=0");
    assert.equal((await redeem(exp)).status, 400);
    const last = await issue();
    await call(admin, "block", { id });
    assert.equal((await redeem(last)).status, 400);
    assert.equal((await call(restored, "read", { b: 10, p: 0 })).status, 403);
  });
test("API Vercel com Auth simulado, cookies e configuração", async (t) => {
  const host = new URL(guest.origin).host;
  Object.assign(process.env, {
    SUPABASE_URL: "https://teste.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "dummy",
    ADMIN_UID: "owner",
    MECTEC_WHATSAPP: guest.whatsapp,
  });
  let uid = "stranger";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.includes("/rest/v1/")) return rpc(url, options);
    const user = { id: uid, email: admin.adminEmail, email_confirmed_at: "ok" };
    if (url.endsWith("/user")) {
      assert.equal(options.headers.Authorization, "Bearer fake");
      return Response.json(user);
    }
    return Response.json({ access_token: "fake", expires_in: 3600, user });
  });
  async function request(op, cookie = "", headers = {}) {
    const res = {
      code: 200,
      setHeader(k, v) {
        this[k] = v;
      },
      status(n) {
        this.code = n;
        return this;
      },
      json(d) {
        this.data = d;
      },
    };
    await handler(
      {
        method: "POST",
        headers: {
          host,
          "content-type": "application/json",
          "x-central": "1",
          "x-visitor": "0",
          cookie,
          ...headers,
        },
        body: { op, email: "test@example.org", password: "mock" },
      },
      res,
    );
    return res;
  }
  const incomplete = await request("status");
  assert.equal(incomplete.code, 503);
  assert.equal(
    incomplete.data.error,
    "Configuração incompleta: SUPABASE_SECRET_KEY",
  );
  process.env.SUPABASE_SECRET_KEY = SECRET;
  assert.equal((await request("login")).code, 403);
  uid = "owner";
  const login = await request("login");
  assert.equal(login.code, 200);
  const cookie = login["Set-Cookie"].split(";")[0];
  assert.equal((await request("status", cookie)).data.admin, true);
  assert.equal(
    (await request("status", cookie, { "x-forwarded-host": "outro.vercel.app" }))
      .data.admin,
    true,
  );
  assert.equal(
    (await request("status", cookie, { "x-visitor": "1" })).data.status,
    "guest",
  );
  assert.equal((await request("status")).code, 401);
});
test("Importação troca o livro inteiro só quando completo", async () => {
  const page = (p, image) =>
    db.query("select public.central_import_page(5,$1,$2,'[]')", [p, image]);
  const commit = (n) => db.query("select public.central_import_commit(5,$1)", [n]);
  await page(0, "qg==");
  await assert.rejects(commit(2)); // falta a página 1: nada muda
  assert.equal((await local(db)("page", 5, 0))[0].image, "/w==");
  await page(1, "qg==");
  await commit(2);
  const [row] = (await local(db)("pages")).filter((r) => r.book === 5);
  assert.deepEqual(row, { book: 5, n: 2, start: 0, last: 1 });
  assert.equal((await local(db)("page", 5, 0))[0].image, "qg==");
});
test.after(() => db.close());
test("API completa do visitante e alteração de perfil sem renovar", async (t) => {
  t.mock.method(globalThis, "fetch", rpc);
  let cookie = "";
  async function send(op, body = {}) {
    const r = {
      code: 200,
      setHeader(k, v) {
        if (k === "Set-Cookie") cookie = v.split(";")[0];
      },
      status(n) {
        this.code = n;
        return this;
      },
      json(d) {
        this.data = d;
      },
    };
    await handler(
      {
        method: "POST",
        headers: {
          cookie,
          host: new URL(guest.origin).host,
          "x-central": "1",
          "x-visitor": "1",
          "content-type": "application/json",
          "x-real-ip": "local-guest",
        },
        body: { op, ...body },
      },
      r,
    );
    assert.equal(r.code, 200);
    return r.data;
  }
  await send("whatsapp", {
    account: "test@example.org",
    phone: "10000000001",
    name: "Cadastro teste",
    consent: true,
  });
  const p = await send("status");
  assert.equal(p.status, "pending");
  assert.ok(p.message.includes(guest.origin + "/?modo=admin&pedido="));
  const id = "wa:" + p.message.split("pedido=")[1];
  const grant = await call(admin, "approve", { id, level: "Técnico", days: 1 });
  const { expires } = grant.data.people.find((u) => u.id === id);
  assert.equal((await send("read", { b: 1, p: 0 })).image, "/w==");
  await call(admin, "reclassify", { id, expires, level: "Cliente" });
  const next = await send("status");
  assert.equal(next.level, "Cliente");
  assert.equal(next.expires, expires);
  await send("logout");
  assert.equal((await send("status")).status, "guest");
});
