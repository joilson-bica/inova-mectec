"use client";
import { useState, useEffect } from "react";
import { accessNotice, recipient, extractPass, codeFromLink } from "./notify";
import { allows, levels, scope } from "./profiles.mjs";
import { books, lengths } from "./books.mjs";
const when = (n: number) =>
  new Date(n).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
async function api(op: string, obj: any = {}) {
  const r = await fetch("/api/central", {
    method: "POST",
    headers: {
      "X-Central": "1",
      "X-Visitor":
        new URLSearchParams(location.search).get("modo") === "admin"
          ? "0"
          : "1",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ op, ...obj }),
    cache: "no-store",
  });
  if (r.status === 401) return { status: "guest" };
  if ([400, 429].includes(r.status))
    throw Error(((await r.json()) as any).error);
  if (!r.ok)
    throw Error(
      r.status === 403
        ? "Acesso indisponível. Verifique sua autorização."
        : "Não foi possível conectar. Recarregue a página ou entre novamente.",
    );
  return r.json() as Promise<any>;
}
function CopyPass({ issued }: { issued: { pass: string; end: number } }) {
  const [state, change] = useState("");
  return (
    <div className="passbox">
      <b>Código de acesso</b>
      <small>
        Uso único · Válido até{" "}
        {new Date(issued.end).toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        })}
      </small>
      <input
        readOnly
        aria-label="Código de acesso"
        value={issued.pass}
        onFocus={(e) => e.target.select()}
        onClick={(e) => e.currentTarget.select()}
      />
      <button
        type="button"
        className="cta"
        onClick={async (e) => {
          const field = e.currentTarget
            .previousElementSibling as HTMLInputElement;
          if (Date.now() >= issued.end) {
            change("expired");
            return;
          }
          try {
            await navigator.clipboard.writeText(issued.pass);
            change("ok");
          } catch {
            field.focus();
            field.select();
            change("manual");
          }
        }}
      >
        {state === "ok" ? "✓ Código copiado" : "Copiar código"}
      </button>
      <small role="status">
        {state === "ok"
          ? "Cole em uma mensagem separada no WhatsApp."
          : state === "manual"
            ? "Código selecionado. Toque em Copiar."
            : state === "expired"
              ? "Código vencido. Gere outro."
              : "Copia somente o código, sem a mensagem."}
      </small>
    </div>
  );
}
function Notice({
  person,
  busy,
  act,
}: {
  person: any;
  busy: boolean;
  act: (op: string, args: any) => Promise<void>;
}) {
  const key = "wa-attempt:" + person.id + ":" + person.expires;
  const [attempt, mark] = useState(false),
    [copy, info] = useState("");
  useEffect(() => {
    try {
      mark(sessionStorage.getItem(key) === "1");
    } catch {}
  }, [key]);
  const [issued, issue] = useState<any>(),
    [working, work] = useState(false),
    [failure, warn] = useState("");
  const wa = person.id.startsWith("wa:");
  useEffect(() => {
    if (!issued) return;
    const t = setTimeout(
      () => {
        issue(undefined);
        info("");
        warn("Código vencido. Gere outro para enviar.");
      },
      Math.max(0, issued.end - Date.now()),
    );
    return () => clearTimeout(t);
  }, [issued]);
  const url = accessNotice(person, Date.now(), issued?.pass);
  if (!url) return null;
  const message = new URL(url).searchParams.get("text") || "";
  function tried() {
    mark(true);
    try {
      sessionStorage.setItem(key, "1");
    } catch {}
  }
  const sent = !!person.sentAt;
  return (
    <div className="notify">
      <b role="status">
        {sent
          ? "✓ Envio marcado manualmente em " + when(person.sentAt)
          : attempt
            ? "Envio sem confirmação"
            : "Acesso liberado • aviso sem registro"}
      </b>
      {person.lastRead && (
        <strong>Última consulta a manual em {when(person.lastRead)}</strong>
      )}
      {wa && (
        <>
          <button
            className="cta"
            disabled={working || busy}
            onClick={async () => {
              if (
                !confirm(
                  "Confirma que +" +
                    recipient(person.phone) +
                    " é o WhatsApp verificado de " +
                    person.name +
                    "? Um novo código invalida o anterior.",
                )
              )
                return;
              // Abre a aba no clique e manda a mensagem com o link de entrada direta.
              const tab = window.open("about:blank", "_blank");
              work(true);
              warn("");
              info("");
              issue(undefined);
              try {
                const fresh = await api("prepareReturn", {
                  id: person.id,
                  phone: person.phone,
                  expires: person.expires,
                });
                issue(fresh);
                const link = accessNotice(person, Date.now(), fresh.pass);
                if (tab) tab.location.href = link;
                tried();
              } catch (e: any) {
                tab?.close();
                warn(e.message);
              } finally {
                work(false);
              }
            }}
          >
            {working
              ? "Gerando…"
              : issued
                ? "Gerar outro link e enviar"
                : "Enviar link de acesso pelo WhatsApp"}
          </button>
          {failure && <p role="alert">{failure}</p>}
          {issued ? (
            <CopyPass key={issued.end} issued={issued} />
          ) : (
            <small>
              Envia um link pessoal que já entra nos manuais (uso único, 15
              minutos). Confira o número antes de enviar.
            </small>
          )}
        </>
      )}
      {(!wa || issued) && (
        <>
          <a
            className={"cta wa" + (attempt || sent ? " tried" : "")}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (Date.now() >= person.expires) {
                e.preventDefault();
                info("Acesso expirado. Atualize o painel.");
                return;
              }
              tried();
            }}
          >
            {attempt || sent
              ? "Abrir WhatsApp novamente"
              : "Avisar pelo WhatsApp"}{" "}
            ↗
          </a>
          <small>
            Confira o número +{recipient(person.phone)} e toque em Enviar no
            WhatsApp. Depois volte aqui para registrar o envio.
          </small>
          {sent ? (
            <button
              disabled={busy}
              onClick={() =>
                act("noticeUndo", { id: person.id, expires: person.expires })
              }
            >
              Desfazer marcação
            </button>
          ) : (
            <button
              disabled={busy}
              onClick={() =>
                act("noticeSent", { id: person.id, expires: person.expires })
              }
            >
              Confirmar que enviei
            </button>
          )}
          <small>
            A confirmação é manual. A Central não recebe comprovante de envio ou
            entrega do WhatsApp.
          </small>
          <button
            onClick={async () => {
              tried();
              try {
                await navigator.clipboard.writeText(message);
                info("Mensagem copiada. Cole na conversa e toque em Enviar.");
              } catch {
                info("Selecione o texto abaixo e copie para o WhatsApp.");
              }
            }}
          >
            Copiar mensagem
          </button>
          {copy && (
            <>
              <small role="status">{copy}</small>
              <textarea
                aria-label="Mensagem para o técnico"
                rows={5}
                readOnly
                value={message}
                onFocus={(e) => e.target.select()}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
export default function Portal({
  manager,
  pedido,
}: {
  manager: boolean;
  pedido: string;
}) {
  const [data, set] = useState<any>(),
    [tab, show] = useState(""),
    [query, search] = useState(""),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [duration, change] = useState<Record<string, number>>({}),
    [loc, open] = useState<number[]>([0, 0]),
    [frame, display] = useState<any>(),
    [filter, choose] = useState("Todos"),
    [zoom, enlarge] = useState(false),
    [waLink, openWa] = useState("");
  const [choices, pick] = useState<Record<string, string>>({});
  const selected = (u: any) =>
    choices[u.id] || (u.status === "active" ? u.level || "Técnico" : "");
  const explain = (u: any) =>
    selected(u) + " • " + scope[levels.indexOf(selected(u))];
  const [b, p] = loc;
  useEffect(() => {
    if (!data?.admin || data.owner || !data.delegateUntil) return;
    const t = setTimeout(
      () => location.reload(),
      Math.max(1000, data.delegateUntil - Date.now() + 500),
    );
    return () => clearTimeout(t);
  }, [data?.admin, data?.owner, data?.delegateUntil]);
  useEffect(() => {
    if (
      b ||
      busy ||
      (!data?.admin && !["active", "pending"].includes(data?.status))
    )
      return;
    let live = true;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const fresh = await api("status");
        if (live) set(fresh);
      } catch {}
    };
    const timer = setInterval(
      tick,
      data.admin ? 12000 : data.status === "pending" ? 4000 : 20000,
    );
    document.addEventListener("visibilitychange", tick);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [b, busy, data?.admin, data?.status, data]);
  async function act(op = "status", args: any = {}) {
    wait(true);
    error("");
    try {
      set(await api(op, args));
    } catch (e: any) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  async function notifyUser(person: any, grantDays?: number) {
    if (busy) return;
    if (grantDays) {
      const period = data.owner
        ? grantDays === 1
          ? "por 24 horas"
          : "por " + grantDays + " dias"
        : "até " + when(data.delegateUntil);
      if (
        !confirm(
          "Liberar " +
            explain(person) +
            " para " +
            person.name +
            " (" +
            person.phone +
            ") " +
            period +
            " e enviar o link de acesso pelo WhatsApp?",
        )
      )
        return;
    }
    // Abre a aba já no clique (senão o navegador bloqueia) e manda o WhatsApp depois.
    const tab = window.open("about:blank", "_blank");
    wait(true);
    error("");
    try {
      const fresh = grantDays
        ? await api("approve", {
            id: person.id,
            level: selected(person),
            days: grantDays,
          })
        : await api("status");
      set(fresh);
      const target =
        fresh.admin &&
        fresh.people?.find(
          (u: any) => u.id === person.id && u.phone === person.phone,
        );
      if (!accessNotice(target))
        throw Error("Confira o cadastro e o prazo de acesso antes de avisar.");
      const ref = { id: target.id, expires: target.expires };
      // Gera o código de uso único e coloca no link: o visitante só toca e entra.
      const pass = target.id.startsWith("wa:")
        ? (await api("prepareReturn", { ...ref, phone: target.phone })).pass
        : "";
      const url = accessNotice(target, Date.now(), pass);
      // Se o navegador bloqueou a aba, mostra um botão em vez de sair do painel.
      if (tab) tab.location.href = url;
      else openWa(url);
      set(await api("noticeSent", ref));
      show("Pessoas");
      choose("Todos");
      search("");
      setFocusId(person.id);
    } catch (e: any) {
      tab?.close();
      error(e.message);
    } finally {
      wait(false);
    }
  }
  const [focusId, setFocusId] = useState("");
  useEffect(() => {
    if (focusId && !busy) {
      document
        .getElementById("person-" + focusId)
        ?.scrollIntoView({ block: "start" });
      setFocusId("");
    }
  }, [focusId, busy]);
  useEffect(() => {
    // Link do WhatsApp com ?codigo=…: entra sozinho, sem o visitante colar nada.
    const code = manager ? "" : codeFromLink(location.search);
    if (!code) {
      act();
      return;
    }
    const clean = new URL(location.href);
    clean.searchParams.delete("codigo");
    history.replaceState(null, "", clean.pathname + clean.search);
    (async () => {
      wait(true);
      error("");
      try {
        await api("redeemReturn", { code });
        set(await api("status"));
      } catch (e: any) {
        // Código vencido ou já usado: se a pessoa já está liberada (link aberto de
        // novo), segue normal; senão mostra o motivo no campo de código.
        let now: any;
        try {
          now = await api("status");
          set(now);
        } catch {}
        if (now?.status !== "active") {
          error(e.message);
          toggle(true);
        }
      } finally {
        wait(false);
      }
    })();
  }, []);
  useEffect(() => {
    if (!b) return;
    let alive = true,
      url = "";
    display(null);
    error("");
    enlarge(false);
    async function load() {
      if (b >= 10) {
        const r = await api("read", { b, p });
        if (alive) display({ ...r, b, p });
        return;
      }
      const page = await api("read", { b, p });
      if (alive)
        display({
          url: "data:image/webp;base64," + page.image,
          links: page.links,
          b,
          p,
        });
    }
    load().catch((e) => {
      if (alive) error(e.message);
    });
    const check = setInterval(async () => {
      try {
        const checkData = await api("status");
        if (checkData.status === "active" && allows(checkData.level, b)) return;
      } catch {}
      if (alive) {
        open([0, 0]);
        set(undefined);
        act();
      }
    }, 12000);
    return () => {
      alive = false;
      clearInterval(check);
      if (url) URL.revokeObjectURL(url);
    };
  }, [b, p]);
  function goto(t: string) {
    show(t);
    search("");
    choose("Todos");
    open([0, 0]);
    act();
  }
  const [recover, toggle] = useState(false);
  const restore = !manager && (
    <div className="notify">
      <button
        className="cta"
        onClick={() => {
          error("");
          toggle(!recover);
        }}
      >
        {recover ? "Voltar" : "Já tenho autorização"}
      </button>
      {recover && (
        <form
          className="pedido"
          onSubmit={async (e) => {
            e.preventDefault();
            const code = extractPass(
              String(new FormData(e.currentTarget).get("pass")),
            );
            if (!code) {
              error(
                "Cole o código de 24 caracteres ou uma única mensagem da MECTEC.",
              );
              return;
            }
            wait(true);
            error("");
            try {
              await api("redeemReturn", { code });
              const next = await api("status");
              if (next.status !== "active")
                throw Error(
                  "Abra a Central no Safari ou Chrome com cookies ativos e peça outro código à MECTEC.",
                );
              toggle(false);
              set(next);
            } catch (x: any) {
              error(x.message);
            } finally {
              wait(false);
            }
          }}
        >
          <p>
            Se voltou ao cadastro, cole o código ou a mensagem inteira do
            WhatsApp. Se recebeu só o link, peça o código na mesma conversa.
          </p>
          <label>
            Código de uso único
            <textarea
              className="pastepass"
              name="pass"
              rows={2}
              required
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Cole o código ou a mensagem aqui"
              onPaste={(e) => {
                const value = extractPass(e.clipboardData.getData("text"));
                if (value) {
                  e.preventDefault();
                  e.currentTarget.value = value;
                  error("");
                }
              }}
            />
          </label>
          {err && <p role="alert">{err}</p>}
          <button className="cta" disabled={busy}>
            {busy ? "Verificando…" : "Abrir meus manuais"}
          </button>
        </form>
      )}
    </div>
  );
  const msg = (err || waLink) && (
    <>
      {err && (
        <p role="alert">
          {err} <button onClick={() => location.reload()}>Recarregar</button>
        </p>
      )}
      {waLink && (
        <p>
          <a
            className="cta wa"
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => openWa("")}
          >
            Abrir WhatsApp com o link de acesso ↗
          </a>
        </p>
      )}
    </>
  );
  if (!data) return msg || <p>Carregando a central…</p>;
  if (manager && !data.admin)
    return (
      <section className="entry">
        <h1>Administração MECTEC</h1>
        <form
          className="pedido"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            wait(true);
            error("");
            try {
              await api("login", {
                email: f.get("email"),
                password: f.get("password"),
              });
              await act();
            } catch (e: any) {
              error(e.message);
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            E-mail
            <input required type="email" name="email" autoComplete="username" />
          </label>
          <label>
            Senha
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          {msg}
          <button className="cta" disabled={busy}>
            Entrar
          </button>
        </form>
        <p>
          <a href="/">Área do visitante</a>
        </p>
      </section>
    );
  if (data.status === "guest")
    return (
      <section className="entry">
        <small>INOVA + MECTEC · CENTRAL DE MANUAIS</small>
        <h1>Central de manuais</h1>
        {restore}
        {!recover && (
          <>
            <h2>Solicitar acesso</h2>
            <p>
              Use o celular em que vai consultar os manuais. Cadastre seu
              WhatsApp, envie a mensagem pronta e volte a esta tela. O e-mail
              serve para identificação.
            </p>
            <form
              className="pedido"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                wait(true);
                error("");
                try {
                  await api("whatsapp", {
                    account: f.get("email"),
                    name: f.get("name"),
                    phone: f.get("phone"),
                    consent: true,
                  });
                  const result = await api("status");
                  if (!result.whatsapp)
                    throw Error(
                      "Abra a central diretamente no Safari ou Chrome com cookies habilitados.",
                    );
                  set(result);
                  location.assign(result.whatsapp);
                } catch (x: any) {
                  error(x.message);
                } finally {
                  wait(false);
                }
              }}
            >
              <label>
                Nome completo
                <input
                  required
                  name="name"
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Seu nome e sobrenome"
                />
              </label>
              <label>
                E-mail
                <input
                  required
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={200}
                  placeholder="voce@empresa.com"
                />
              </label>
              <label>
                WhatsApp com DDD
                <input
                  required
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  maxLength={30}
                  placeholder="(53) 99999-9999"
                />
              </label>
              <span>Fora do Brasil, inclua + e o código do país.</span>
              <p>
                A MECTEC usa seus dados para verificar o pedido e registra
                e-mail, manual, data e hora das consultas.
              </p>
              {err && <p role="alert">{err}</p>}
              <button className="cta" disabled={busy}>
                {busy ? "Aguarde…" : "Cadastrar e abrir WhatsApp"}
              </button>
            </form>
          </>
        )}
      </section>
    );
  const exit = (data.admin || data.visitor) && (
    <button
      onClick={async () => {
        try {
          await api("logout");
          location.reload();
        } catch {
          error("Não foi possível sair. Tente novamente.");
        }
      }}
    >
      Sair
    </button>
  );
  if (data.whatsapp)
    return (
      <section className="entry">
        <small>PEDIDO {data.reference} · PENDENTE</small>
        <h1>Confirme no WhatsApp</h1>
        <p>
          Envie a mensagem pelo número <b>{data.profile.phone}</b> para a MECTEC
          em <b>{data.contact}</b>. Toque em <b>Enviar</b> no WhatsApp.
        </p>
        <a className="cta" href={data.whatsapp} rel="noreferrer">
          Abrir WhatsApp ↗
        </a>
        <p role="status">
          Já enviou? Volte a esta aba e aguarde. Os manuais aparecem aqui após a
          aprovação. Se voltar pelo QR Code, toque em <b>Acessar manuais</b> no
          mesmo navegador. Evite tocar em Sair.
        </p>
        <button onClick={() => act()}>Verificar liberação</button>
        {restore}
        {msg}
        <details>
          <summary>O WhatsApp não abriu?</summary>
          <p>Copie a mensagem abaixo e envie para {data.contact}.</p>
          <textarea
            rows={7}
            readOnly
            value={data.message}
            onFocus={(e) => e.target.select()}
          />
        </details>
        {exit}
      </section>
    );
  if (b >= 10)
    return (
      <section>
        <button onClick={() => goto("Manuais")}>‹ Manuais</button>
        <h1>{books[b]}</h1>
        {b <= 12 && (
          <nav>
            {["PT", "EN", "ES"].map((l, i) => (
              <button
                className={p === i ? "active" : ""}
                key={l}
                onClick={() => open([b, i])}
              >
                {l}
              </button>
            ))}
          </nav>
        )}
        {msg}
        {frame?.b === b && frame?.p === p ? (
          frame.image ? (
            <img
              style={{ width: "100%" }}
              alt={books[b]}
              src={"data:image/webp;base64," + frame.image}
            />
          ) : (
            <>
              <p>
                Guia do cliente para acompanhar o instalador. As ligações e os
                testes cabem ao técnico qualificado.
              </p>
              {frame.steps?.map(([title, line]: string[], i: number) => (
                <article key={title}>
                  <b>
                    {i + 1}. {title}
                  </b>
                  <p>{line}</p>
                </article>
              ))}
            </>
          )
        ) : (
          !err && <p>Abrindo guia…</p>
        )}
      </section>
    );
  if (b)
    return (
      <div className="reader">
        <div className="line">
          <button onClick={() => goto("Manuais")}>‹ Manuais</button>
          <b>
            {p + 1} / {lengths[b]}
          </b>
          <button onClick={() => enlarge(!zoom)}>
            {zoom ? "Ajustar" : "Ampliar"}
          </button>
        </div>
        {msg}
        <div className="scroll">
          {frame?.b === b && frame?.p === p ? (
            <div className="sheet" style={{ width: zoom ? "180%" : "100%" }}>
              <img alt={books[b] + " • página " + (p + 1)} src={frame.url} />
              {frame.links.map(([x, y, w, h, d]: any, i: number) => {
                const style = {
                  left: x + "%",
                  top: y + "%",
                  width: w + "%",
                  height: h + "%",
                };
                return typeof d === "string" ? (
                  <a
                    key={i}
                    aria-label="Fabricante"
                    style={style}
                    href={d}
                    target="_blank"
                    rel="noreferrer"
                  />
                ) : (
                  <button
                    key={i}
                    aria-label={
                      d[0] ? books[d[0]] + " página " + (d[1] + 1) : "Menu"
                    }
                    style={style}
                    onClick={() => (d[0] ? open(d) : goto("Manuais"))}
                  />
                );
              })}
            </div>
          ) : (
            !err && <p>Abrindo página…</p>
          )}
        </div>
        <div className="line">
          <button disabled={!p} onClick={() => open([b, p - 1])}>
            Anterior
          </button>
          <button onClick={() => open([b, 0])}>Capa</button>
          <button
            disabled={p + 1 >= lengths[b]}
            onClick={() => open([b, p + 1])}
          >
            Próxima
          </button>
        </div>
      </div>
    );
  if (data.status !== "active")
    return (
      <section>
        {exit}
        <h1>
          {data.status === "blocked" ? "Acesso bloqueado" : "Acesso vencido"}
        </h1>
        <p>Solicite uma revisão à MECTEC.</p>
        {restore}
        {msg}
      </section>
    );
  const people: any[] = data.people || [],
    events: any[] = data.events || [],
    current = tab || (data.admin ? "Pessoas" : "Manuais");
  const status = (u: any) =>
    u.status === "blocked"
      ? "Bloqueados"
      : u.status === "pending"
        ? "Pendentes"
        : u.expires > Date.now()
          ? "Ativos"
          : "Expirados";
  const matches = (s: string) =>
    s.toLowerCase().includes(query.trim().toLowerCase());
  const rows = pedido
    ? people.filter((u) => u.id === "wa:" + pedido)
    : people.filter(
        (u) =>
          (matches(u.name + " " + u.email) ||
            (/^[+ ().0-9-]+$/.test(query) &&
              query.match(/[0-9]/) &&
              u.phone?.includes(query.replace(/[^0-9]/g, "")))) &&
          (filter === "Todos" || status(u) === filter),
      );
  const shown = events.filter((e) =>
    matches(e.email + " " + books[e.book] + " " + e.label),
  );
  return (
    <>
      <div className="line">
        <div>
          <small>
            {data.admin ? "ADMINISTRAÇÃO" : "ACESSO ATÉ " + when(data.expires)}
          </small>
          <h1>Central de manuais</h1>
        </div>
        <button disabled={busy} onClick={() => act()}>
          {busy ? "…" : "Atualizar"}
        </button>
      </div>
      <p className="identity">
        {data.email} {exit}
      </p>
      {msg}
      {!pedido && data.admin && (
        <nav>
          {["Pessoas", "Histórico", "Manuais"].map((t) => (
            <button
              key={t}
              className={current === t ? "active" : ""}
              onClick={() => goto(t)}
            >
              {t}
            </button>
          ))}
        </nav>
      )}
      {!pedido && current === "Pessoas" && (
        <>
          <div className="notice">
            <b>Pedidos pelo WhatsApp</b>
            <br />
            Confira o número do remetente e a referência antes de liberar. O
            cadastro aparece aqui mesmo que a pessoa ainda não tenha enviado a
            mensagem.
          </div>
        </>
      )}
      {current === "Pessoas" && (
        <>
          {pedido ? (
            <a href="/?modo=admin">‹ Todos os pedidos</a>
          ) : (
            <>
              <div className="stats">
                {["Pendentes", "Ativos", "Bloqueados", "Expirados"].map(
                  (s, i) => (
                    <button
                      key={s}
                      className={filter === s ? "chosen" : ""}
                      onClick={() => choose(filter === s ? "Todos" : s)}
                    >
                      <strong>
                        {people.filter((u) => status(u) === s).length}
                      </strong>
                      {s}
                    </button>
                  ),
                )}
              </div>
              <div className="line">
                <h2>{filter === "Todos" ? "Controle de acesso" : filter}</h2>
                <button
                  onClick={() => {
                    choose("Todos");
                    search("");
                  }}
                >
                  Ver todos
                </button>
              </div>
              <input
                type="search"
                placeholder="Buscar por nome, e-mail ou telefone"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </>
          )}
          {!rows.length && (
            <section>
              <h2>
                {pedido
                  ? "Pedido não encontrado"
                  : people.length
                    ? "Nenhum resultado"
                    : "Aguardando o primeiro pedido"}
              </h2>
              <p>
                {pedido
                  ? "Confira a referência com o solicitante."
                  : "Toque em Atualizar para consultar os novos pedidos."}
              </p>
            </section>
          )}
          {rows.map((u) => (
            <section id={"person-" + u.id} key={u.id}>
              <small>
                {
                  {
                    Ativos: "ATIVO",
                    Pendentes: "PENDENTE",
                    Bloqueados: "BLOQUEADO",
                    Expirados: "EXPIRADO",
                  }[status(u)]
                }{" "}
                {u.id.startsWith("wa:") &&
                  " · WHATSAPP " + u.id.slice(3, 11).toUpperCase()}
              </small>
              <h2>{u.name}</h2>
              <b>{u.email}</b>
              {u.id.startsWith("wa:") && (
                <p className="notice">
                  Confira se o remetente é <strong>{u.phone}</strong> e se o
                  pedido é <strong>{u.id.slice(3, 11).toUpperCase()}</strong>.
                  Confirme a identidade antes de liberar. E-mail não verificado.
                </p>
              )}
              {u.phone ? (
                <a className="tel" href={"tel:" + u.phone}>
                  Ligar para {u.phone}
                </a>
              ) : (
                <p>Telefone não informado</p>
              )}
              <p>
                {status(u) === "Ativos"
                  ? "Até " + when(u.expires)
                  : "Atualizado em " + when(u.changed)}
              </p>
              {recipient(u.phone) && status(u) === "Ativos" && (
                <Notice
                  key={u.id + u.expires}
                  person={u}
                  busy={busy}
                  act={act}
                />
              )}
              {status(u) === "Ativos" && (
                <p>
                  <b>Perfil atual · {u.level || "Técnico (acesso anterior)"}</b>
                </p>
              )}
              {(data.owner || u.status === "pending") && (
                <div className="grant">
                  <label>
                    Perfil de acesso
                    <select
                      value={selected(u)}
                      onChange={(e) =>
                        pick({ ...choices, [u.id]: e.target.value })
                      }
                    >
                      <option value="" disabled>
                        Escolha o perfil
                      </option>
                      {levels.map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </select>
                  </label>
                  <p>
                    {selected(u)
                      ? scope[levels.indexOf(selected(u))]
                      : "Selecione Operador, Cliente ou Técnico para liberar."}
                  </p>
                  {status(u) === "Ativos" &&
                  selected(u) !== (u.level || "Técnico") ? (
                    <button
                      className="cta"
                      disabled={busy}
                      onClick={() =>
                        confirm(
                          "Alterar para " +
                            explain(u) +
                            " e manter o vencimento de " +
                            u.name +
                            "?",
                        ) &&
                        act("reclassify", {
                          id: u.id,
                          level: selected(u),
                          expires: u.expires,
                        })
                      }
                    >
                      Salvar perfil sem renovar
                    </button>
                  ) : (
                    <>
                      {data.owner && (
                        <label>
                          Validade
                          <select
                            value={
                              duration[u.id] || (u.id.startsWith("wa:") ? 1 : 7)
                            }
                            onChange={(e) =>
                              change({
                                ...duration,
                                [u.id]: Number(e.target.value),
                              })
                            }
                          >
                            {[1, 7, 30].map((n) => (
                              <option key={n} value={n}>
                                {n === 1 ? "24 horas" : n + " dias"}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <div className="actions">
                        {recipient(u.phone) && u.status === "pending" && (
                          <button
                            className="cta wa"
                            disabled={busy || !selected(u)}
                            onClick={() =>
                              notifyUser(
                                u,
                                data.owner
                                  ? duration[u.id] ||
                                      (u.id.startsWith("wa:") ? 1 : 7)
                                  : 1,
                              )
                            }
                          >
                            Liberar e enviar pelo WhatsApp
                          </button>
                        )}
                        <button
                          className="cta"
                          disabled={busy || !selected(u)}
                          onClick={() =>
                            confirm(
                              "Liberar " +
                                explain(u) +
                                " para " +
                                u.email +
                                (data.owner
                                  ? " por " +
                                    (duration[u.id] ||
                                      (u.id.startsWith("wa:") ? 1 : 7)) +
                                    " dia(s)"
                                  : " até " + when(data.delegateUntil)) +
                                "?",
                            ) &&
                            act("approve", {
                              id: u.id,
                              level: selected(u),
                              days: data.owner
                                ? duration[u.id] ||
                                  (u.id.startsWith("wa:") ? 1 : 7)
                                : 1,
                            })
                          }
                        >
                          {status(u) === "Ativos"
                            ? "Renovar"
                            : u.status === "pending" && recipient(u.phone)
                              ? "Só liberar"
                              : "Liberar"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
              <div className="actions">
                {u.status !== "blocked" && (
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() =>
                      confirm("Bloquear " + u.email + "?") &&
                      act("block", { id: u.id })
                    }
                  >
                    Bloquear
                  </button>
                )}
              </div>
            </section>
          ))}
        </>
      )}
      {current === "Histórico" && (
        <>
          <h2>Atividade recente</h2>
          <p>
            Últimos 300 registros em horário de Brasília. Consultas ao mesmo
            manual são agrupadas por um minuto. O registro indica solicitação da
            página, sem comprovar leitura.
          </p>
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Filtrar por e-mail, manual ou ação"
          />
          {shown.map((e, i) => (
            <article key={i}>
              <time>{when(e.at)}</time>
              <b>{e.book ? books[e.book] : e.label}</b>
              <div>{e.email}</div>
            </article>
          ))}
          {!shown.length && <p>Nenhum registro encontrado.</p>}
        </>
      )}
      {current === "Manuais" && (
        <>
          {!data.admin && (
            <p className="notice">
              <b>Acesso liberado · {data.level}</b>
              <br />
              Toque no guia que deseja consultar.
            </p>
          )}
          {["Operação", "Instalação", "Manuais técnicos"].map((title, k) => {
            const ids = [
              [10, 11, 12],
              [13, 14],
              [1, 2, 3, 4, 5, 6, 7, 8, 9],
            ][k].filter((i) => allows(data.level, i));
            return ids.length ? (
              <section key={title}>
                <h2>{title}</h2>
                {ids.map((i) => (
                  <button key={i} className="book" onClick={() => open([i, 0])}>
                    <b>{books[i]}</b>
                    <span>
                      {k === 0
                        ? "PT · EN · ES"
                        : k === 1
                          ? "Guia do cliente"
                          : lengths[i] + " pág."}{" "}
                      ›
                    </span>
                  </button>
                ))}
              </section>
            ) : null;
          })}
          <p>As consultas ficam registradas com e-mail, data e hora.</p>
        </>
      )}
    </>
  );
}
