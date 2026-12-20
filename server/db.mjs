// Acesso ao banco pela API do Supabase (SUPABASE_URL), sem conexão Postgres direta.
// Todas as consultas passam pela função public.central_q (supabase/01.sql), que só a chave
// secreta pode executar. Nunca use essa chave no navegador.
export function supabase(url, key, timeout = 15000) {
  const headers = {
    apikey: key,
    "Content-Type": "application/json",
    // Chaves novas (sb_secret_…) vão só no apikey; a service_role antiga é um JWT e vai também no Authorization.
    ...(key.startsWith("sb_") ? {} : { Authorization: "Bearer " + key }),
  };
  async function rpc(fn, body) {
    const r = await fetch(url + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    const data = await r.json().catch(() => null);
    if (!r.ok)
      throw Object.assign(
        Error("Supabase " + r.status + " " + (data?.message || "")),
        { code: data?.code || "HTTP" + r.status },
      );
    return data;
  }
  return { rpc, q: (name, ...args) => rpc("central_q", { q: name, a: args }) };
}
// Mesma função, chamada direto num banco local (PGlite) nos testes e no `npm start`.
export const local =
  (db) =>
  async (name, ...args) =>
    (
      await db.query("select public.central_q($1,$2::jsonb) as r", [
        name,
        JSON.stringify(args),
      ])
    ).rows[0].r;
