export function recipient(phone: string = "") {
  if (/^\+[1-9]\d{7,14}$/.test(phone)) return phone.slice(1);
  if (/^[1-9]\d{9,10}$/.test(phone)) return "55" + phone;
  return "";
}

export function accessNotice(person: any, now = Date.now(), pass = "") {
  if (!person || person.status !== "active" || !(person.expires > now))
    return "";
  const number = recipient(person.phone);
  if (!number) return "";
  const first = person.name?.trim().split(/\s/)[0] || "";
  const greeting = /^\p{L}[\p{L}\p{M}-]{0,29}$/u.test(first)
    ? "Olá, " + first + "!"
    : "Olá!";
  const until = new Date(person.expires).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const msg = pass
    ? [
        "✅ *Acesso autorizado pela MECTEC*",
        greeting +
          " Seu perfil é " +
          person.level +
          ". Acesso até " +
          until +
          " (Brasília).",
        "📚 *Toque no link para abrir seus manuais:*",
        accessLink(pass),
        "O link entra sozinho, é de uso único e vale por 15 minutos. Não compartilhe.",
        "Se o link não abrir, toque em *Já tenho autorização* na Central e cole este código:",
        pass,
      ].join("\n\n")
    : [
        "✅ *Acesso autorizado*",
        greeting +
          " A MECTEC liberou seu acesso à Central INOVA no perfil " +
          (person.level || "Técnico") +
          " até " +
          until +
          " (horário de Brasília).",
        "📚 *Abra os manuais no mesmo navegador e celular do cadastro*",
        location.origin + "/?modo=visitante",
        "Pelo QR Code, toque em *Acessar manuais*. Sua lista abre automaticamente no navegador do cadastro.",
        "Se o pedido ainda aparecer, toque em *Verificar liberação*.",
      ].join("\n\n");
  // Link direto (sem o redirecionamento do wa.me, que troca emojis por �).
  return (
    "https://api.whatsapp.com/send?phone=" +
    number +
    "&text=" +
    encodeURIComponent(msg)
  );
}

/** Link que abre a Central já entrando com o código (ver `codeFromLink`). */
export const accessLink = (pass: string) =>
  location.origin + "/?modo=visitante&codigo=" + pass;

/** Código vindo do link do WhatsApp (?codigo=…), ou "" se não houver. */
export function codeFromLink(search: string) {
  const code = (new URLSearchParams(search).get("codigo") || "").toUpperCase();
  return /^[A-F0-9]{24}$/.test(code) ? code : "";
}

export function extractPass(value: string) {
  const lines = value
    .trim()
    .toUpperCase()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[A-F0-9]{24}$/.test(line));
  return lines.length === 1 ? lines[0] : "";
}
