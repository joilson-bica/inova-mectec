import { randomBytes, randomUUID, createHash } from "node:crypto";
import { allows, levels } from "../ui/profiles.mjs";
import { lengths } from "../ui/books.mjs";
export const digest = (v) => createHash("sha256").update(v).digest("hex");
const day = 86400000;
const fail = (error = "Sem permissão.", status = 403) => ({
  status,
  data: { error },
});
const ok = (data = {}, session) => ({ status: 200, data, session });
// `q(nome, ...valores)` executa uma consulta nomeada de public.central_q (supabase/01.sql).
export async function service(q, input, ctx) {
  const { admin, token, origin, whatsapp, adminEmail, ip } = ctx;
  const { op, id, b, p, level, days } = input;
  const now = Date.now();
  const rows = q;
  const one = async (...args) => (await rows(...args))[0];
  const log = (email, label, book = 0) => rows("log", email, label, book, now);
  async function issue(uid, end) {
    const secret = randomBytes(32).toString("hex");
    await rows("session_new", digest(secret), uid, end);
    return ok({ ok: true }, secret);
  }
  if (["whatsapp", "redeemReturn", "login"].includes(op)) {
    const key = digest(ip + "|" + op + "|" + Math.floor(now / 600000));
    // Também apaga limites, sessões e códigos vencidos.
    const r = await one("limit", key, now, now + 600000);
    if (r.n > 15) return fail("Muitas tentativas. Aguarde dez minutos.", 429);
    if (op === "login") return ok();
  }
  if (op === "logout") {
    await rows("session_del", digest(token));
    return ok({}, "");
  }
  if (op === "whatsapp") {
    const { name, account, phone, consent } = input;
    if (
      consent !== true ||
      ![name, account, phone].every(
        (v) => typeof v === "string" && v.length <= 200,
      )
    )
      return fail("Confira o cadastro.", 400);
    const tel = phone.replace(/[ ().-]/g, ""),
      email = account.trim().toLowerCase();
    if (
      !/^(?:[1-9]\d{9,10}|\+[1-9]\d{7,14})$/.test(tel) ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      name.trim().length < 2 ||
      name.length > 100 ||
      /[\p{C}]/u.test(name + email)
    )
      return fail("Confira nome, e-mail e telefone.", 400);
    if (
      (
        await one("signups", email, tel, now - 3600000)
      ).n >= 5
    )
      return fail("Aguarde antes de repetir o cadastro.", 429);
    const uid = "wa:" + randomUUID();
    await rows("person_new", uid, name.trim(), email, tel, now);
    return issue(uid, now + 31 * day);
  }
  if (op === "redeemReturn") {
    const invalid = () =>
      fail(
        "Código inválido, vencido ou já usado. Peça outro código à MECTEC.",
        400,
      );
    if (typeof input.code !== "string" || !/^[A-F0-9]{24}$/.test(input.code))
      return invalid();
    const hash = digest(input.code);
    // Apaga o código e devolve a pessoa numa só operação: uso único.
    const user = await one("redeem", hash, Date.now());
    if (!user) return invalid();
    await log(user.email, "Acesso recuperado");
    return issue(user.id, +user.expires);
  }
  const visitor = admin
    ? null
    : await one("visitor", digest(token), now);
  const active = visitor?.status === "active" && +visitor.expires > now;
  if (op === "read") {
    if (
      !Number.isInteger(b) ||
      !Number.isInteger(p) ||
      p < 0 ||
      b < 1 ||
      b >= lengths.length ||
      p >= lengths[b] ||
      (!admin && (!active || !allows(visitor.level, b)))
    )
      return fail();
    const email = admin ? adminEmail : visitor.email;
    const page = b <= 12 ? await one("page", b, p) : null;
    if (b <= 12 && !page)
      return fail("Esta página ainda não foi importada. Avise a MECTEC.", 400);
    // Registra a consulta, no máximo uma por minuto por manual.
    await rows("consult", email, b, now);
    if (page) return ok(page);
    if (b === 13 || b === 14)
      return ok({
        steps:
          b === 13
            ? [
                [
                  "Antes da visita",
                  "Fotografe a placa de identificação. Informe o modelo, a capacidade e se a máquina tem barreira sanitária.",
                ],
                [
                  "Local e utilidades",
                  "Compare as medidas do acesso e da base com o desenho do fabricante. Identifique os pontos de água, drenagem, energia e dosagem para o instalador.",
                ],
                [
                  "Na entrega",
                  "Peça ao técnico o registro dos testes de abastecimento, drenagem, trava da porta e centrifugação. Anote a data e o responsável.",
                ],
              ]
            : [
                [
                  "Antes da visita",
                  "Envie uma foto da placa e informe se o aquecimento é elétrico ou a gás. Separe o desenho de instalação do modelo.",
                ],
                [
                  "Local e utilidades",
                  "Identifique a rota de exaustão, a entrada de ar e o espaço de manutenção. Peça ao instalador que valide esses pontos e o fornecimento de energia ou gás.",
                ],
                [
                  "Na entrega",
                  "Solicite os registros de teste da porta, exaustão, aquecimento e resfriamento. Para gás, solicite também o registro do teste de estanqueidade.",
                ],
              ],
      });
  }
  if (!admin) {
    if (op !== "status") return fail();
    if (!visitor) return ok({ status: "guest" });
    const { name, email, phone, status, id: uid } = visitor;
    const out = {
      visitor: true,
      profile: { name, phone },
      email,
      status: status === "active" && !active ? "expired" : status,
      expires: +visitor.expires,
      level: active ? visitor.level : null,
    };
    if (status === "pending") {
      out.reference = uid.slice(3, 11).toUpperCase();
      out.contact = "+" + whatsapp;
      out.message =
        "Olá, MECTEC! Solicito acesso aos manuais. Pedido " +
        out.reference +
        "\n" +
        origin +
        "/?modo=admin&pedido=" +
        uid.slice(3);
      out.whatsapp =
        "https://wa.me/" +
        whatsapp +
        "?text=" +
        encodeURIComponent(out.message);
    }
    return ok(out);
  }
  if (op !== "status") {
    if (typeof id !== "string") return fail();
    const person = await one("person", id);
    if (!person) return fail();
    const live =
      person.status === "active" &&
      +person.expires > now &&
      +person.expires === input.expires;
    let action;
    if (
      op === "approve" &&
      levels.includes(level) &&
      [1, 7, 30].includes(days)
    ) {
      await rows("approve", level, now + days * day, now, id);
      action = "Liberação • " + level + " • " + days + " dia(s)";
    } else if (op === "block") {
      await rows("block", now, id); // também encerra as sessões
      action = "Bloqueio";
    } else if (live && op === "reclassify" && levels.includes(level)) {
      await rows("reclassify", level, now, id);
      action = "Perfil: " + level;
    } else if (live && ["noticeSent", "noticeUndo"].includes(op)) {
      await rows("notice", op === "noticeSent" ? now : null, id);
      action =
        op === "noticeSent" ? "Envio marcado manualmente" : "Marcação desfeita";
    } else if (live && op === "prepareReturn" && input.phone === person.phone) {
      const pass = randomBytes(12).toString("hex").toUpperCase(),
        end = Math.min(now + 900000, +person.expires);
      await rows("code_new", id, digest(pass), end);
      await log(person.email, "Código gerado");
      return ok({ pass, end });
    } else return fail();
    if (["block", "approve", "reclassify"].includes(op))
      await rows("code_clear", id);
    await log(person.email, action);
  }
  const people = await rows("people");
  const events = await rows("events");
  return ok({
    admin: true,
    owner: true,
    status: "active",
    level: "Técnico",
    email: adminEmail,
    people: people.map((p) => ({
      ...p,
      expires: +p.expires,
      changed: +p.changed,
      sentAt: +p.sent,
    })),
    events: events.map((e) => ({ ...e, at: +e.at })),
  });
}
