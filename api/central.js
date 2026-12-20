import { supabase } from "../server/db.mjs";
import { service } from "../server/service.mjs";
let db;
const cookie = (key, value, age) =>
  "__Host-" +
  key +
  "=" +
  value +
  "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=" +
  age;
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const stop = (status, error) => res.status(status).json({ error });
  try {
    const {
      SUPABASE_URL: url,
      SUPABASE_PUBLISHABLE_KEY: key,
      ADMIN_UID: uid,
      MECTEC_WHATSAPP: whatsapp,
      SUPABASE_SECRET_KEY: secret,
    } = process.env;
    const origin =
      process.env.APP_ORIGIN || "https://" + process.env.VERCEL_URL;
    if (
      !key ||
      !uid ||
      !secret ||
      !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
      !/^\d{10,15}$/.test(whatsapp || "")
    )
      return stop(503, "Configuração incompleta.");
    if (
      req.method !== "POST" ||
      req.headers.origin !== origin ||
      req.headers["x-central"] !== "1" ||
      !req.headers["content-type"]?.startsWith("application/json")
    )
      return stop(403, "Origem inválida.");
    const input = req.body;
    if (
      !input ||
      typeof input.op !== "string" ||
      JSON.stringify(input).length > 4096
    )
      return stop(400, "Pedido inválido.");
    const get = (name) =>
      req.headers.cookie
        ?.split(/; */)
        .find((s) => s.startsWith("__Host-" + name + "="))
        ?.slice(8 + name.length) || "";
    const ctx = {
      admin: false,
      origin,
      whatsapp,
      token: get("visitor"),
      ip: String(
        req.headers["x-vercel-forwarded-for"] ||
          req.headers["x-real-ip"] ||
          "shared",
      ),
    };
    const auth = (path, options) =>
      fetch(url + "/auth/v1/" + path, {
        ...options,
        headers: {
          apikey: key,
          "Content-Type": "application/json",
          ...options.headers,
        },
        signal: AbortSignal.timeout(6000),
      });
    db ??= supabase(url, secret);
    const run = () => service(db.q, input, ctx);
    if (input.op === "login") {
      const limit = await run();
      if (limit.status !== 200) return stop(limit.status, limit.data.error);
      const { email, password } = input;
      if (typeof email !== "string" || typeof password !== "string")
        return stop(400, "Informe e-mail e senha.");
      const r = await auth("token?grant_type=password", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (!r.ok) return stop(403, "Confira os dados de acesso.");
      const a = await r.json();
      if (a.user?.id !== uid || !a.user.email_confirmed_at || !a.access_token)
        return stop(403, "Acesso restrito.");
      res.setHeader(
        "Set-Cookie",
        cookie("admin", a.access_token, Math.min(a.expires_in, 3600)),
      );
      return res.json({ ok: true });
    }
    if (req.headers["x-visitor"] === "0") {
      if (input.op === "logout") {
        res.setHeader("Set-Cookie", cookie("admin", "", 0));
        return res.json({ ok: true });
      }
      const bearer = get("admin");
      if (!bearer) return stop(401, "Entre novamente.");
      const r = await auth("user", {
        headers: { Authorization: "Bearer " + bearer },
      });
      if (!r.ok) return stop(401, "Entre novamente.");
      const user = await r.json();
      if (user.id !== uid || !user.email_confirmed_at)
        return stop(403, "Acesso restrito.");
      ctx.admin = true;
      ctx.adminEmail = user.email;
    }
    const out = await run();
    if (out.session !== undefined)
      res.setHeader(
        "Set-Cookie",
        cookie("visitor", out.session, out.session ? 2678400 : 0),
      );
    return res.status(out.status).json(out.data);
  } catch (e) {
    // Aparece nos logs da Vercel (Functions). Não inclui chaves nem dados do pedido.
    console.error("Central", e?.code || "internal", e?.message || "");
    return stop(500, "Serviço indisponível. Tente novamente.");
  }
}
