"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/supabase/client";
import { LogoutButton } from "./LogoutButton";
import { ManageSubscription } from "./ManageSubscription";
import {
  Plus,
  ArrowRight,
  Mail,
  MoreHorizontal,
  Play,
  Pencil,
  X,
  UserRound,
} from "lucide-react";
type Member = {
  id: string;
  email: string;
  seat?: boolean;
  owner?: boolean;
  until?: string | null;
};
type Data = {
  email: string;
  org: string | null;
  name: string;
  seats: number;
  ends: string | null;
  enabled: boolean;
  admin: boolean;
  seat: boolean;
  pro: boolean;
  personalEnd: string | null;
  billing: boolean;
  staff: Member[] | null;
  pending: Member[] | null;
  products: { pack: boolean; status: string; expires_at: string }[];
};
export default function Area({
  data: d,
  locale,
}: {
  data: Data;
  locale: "es" | "en";
}) {
  const en = locale === "en",
    L = (a: string, b: string) => (en ? b : a);
  const [tab, setTab] = useState("home"),
    [modal, show] = useState(""),
    [person, pick] = useState<Member>(),
    [clip, play] = useState(0),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const admin = d.admin,
    club = !!d.org,
    extra = d.products.length > 0,
    pack = d.products.some((x) => x.pack);
  const staff = d.staff || [],
    pending = d.pending || [],
    used = staff.filter((x) => x.seat).length,
    free = Math.max(0, d.seats - used - pending.length);
  const date = (v: string | null) =>
    v
      ? new Date(v).toLocaleDateString(en ? "en-GB" : "es-ES", {
          dateStyle: "long",
          timeZone: "Europe/Madrid",
        })
      : "—";
  const account = L("Mi cuenta", "My account"),
    invite = L("Invitar entrenador", "Invite coach"),
    rename = L("Editar club", "Edit club"),
    plan = admin
      ? L("Suscripción", "Subscription")
      : L("Mi licencia", "My license"),
    active = L("Activo", "Active");
  const email = d.email,
    store =
      "https://apps.apple.com/" +
      (en ? "" : "es/") +
      "app/drawsports/id6756434573";
  const tabs: Record<string, string> = {
    home: admin ? L("Equipo", "Team") : L("Inicio", "Home"),
    ...(club ? { plan } : {}),
    ...(club && extra ? { software: pack ? "Pack Pro" : "CutSports" } : {}),
    academy: "Academy",
  };
  useEffect(() => {
    document.documentElement.lang = locale;
    const sync = () =>
      setTab(
        Object.keys(tabs).includes(location.hash.slice(1))
          ? location.hash.slice(1)
          : "home",
      );
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [locale, club, extra, pack]);
  useEffect(() => {
    fail("");
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  function go(t: string) {
    location.hash = t;
    setTab(t);
    window.scrollTo(0, 0);
  }
  const badge = (ok: boolean, text: string) => (
    <span className={"tag " + (ok ? "" : "amber")}>{text}</span>
  );
  const detail = (a: string, b: string) => (
    <div className="detail">
      <span>{a}</span>
      <strong>{b}</strong>
    </div>
  );
  const reserved = person && "until" in person;
  const action =
    modal === "invite"
      ? invite
      : modal === "rename"
        ? rename
        : reserved
          ? L("Cancelar invitación", "Cancel invitation")
          : person?.owner
            ? person.seat
              ? L("Liberar mi plaza", "Release my seat")
              : L("Usar una plaza", "Use a seat")
            : L("Retirar acceso", "Remove access");
  async function save(value: string) {
    if (!admin || !club || busy) return;
    wait(true);
    fail("");
    try {
      const db = createClient();
      const {
        data: { user },
      } = await db.auth.getUser();
      if (user?.email !== email) throw Error();
      const org_id = d.org;
      const body =
        modal === "rename"
          ? { org_id, name: value, action: "update" }
          : modal === "invite"
            ? { org_id, email: value, locale }
            : reserved
              ? { action: "cancel", invite_id: person?.id }
              : person?.owner
                ? {
                    org_id,
                    locale,
                    action: "toggle_owner_seat",
                    consumes_seat: !person.seat,
                  }
                : {
                    org_id,
                    locale,
                    action: "remove_member",
                    member_id: person?.id,
                  };
      const result = await db.functions.invoke(
        modal === "invite" || (reserved && modal === "member")
          ? "invite-org-member"
          : "update-org",
        { body },
      );
      if (result.error || !result.data?.success) throw Error();
      location.reload();
    } catch {
      wait(false);
      fail(
        L(
          "No se pudo completar. Comprueba los datos y las plazas disponibles.",
          "Unable to complete. Check the details and available seats.",
        ),
      );
    }
  }
  const topics = ((a: string[], b: string[]) => (en ? b : a))(
    [
      "Elige la herramienta adecuada",
      "Crea tu botonera",
      "Etiqueta un bloqueo directo",
      "Filtra las jugadas",
      "Destaca al defensor",
      "Dibuja una rotación",
      "Ralentiza una jugada",
      "Prepara una selección de clips",
      "Explica el bloqueo directo",
      "Del vídeo a la pizarra",
      "Dibuja en media pista",
      "Exporta tus clips",
    ],
    [
      "Choose the right tool",
      "Create your button set",
      "Tag a pick and roll",
      "Filter your plays",
      "Highlight the defender",
      "Draw a rotation",
      "Slow down a play",
      "Build a clip selection",
      "Explain the pick and roll",
      "From video to whiteboard",
      "Draw on the half court",
      "Export your clips",
    ],
  );
  const code = (i: number) => String(i + 1).padStart(2, "0"),
    lang = locale.toUpperCase(),
    film = "AC" + code(clip) + "-" + lang;
  const lessons = (n: number) => (
    <div className="lessons">
      {topics.slice(0, n).map((t, i) => (
        <button
          key={i}
          className="lesson"
          onClick={() => {
            play(i);
            show("video");
          }}
        >
          <div className="thumb">
            <img src={"/account/" + lang + code(i) + ".jpg"} alt="" />
            <i>
              <Play />
            </i>
          </div>
          <div>
            <small>
              {L("Lección", "Lesson")} {code(i)}
            </small>
            <h3>{t}</h3>
          </div>
        </button>
      ))}
    </div>
  );
  const ipad = (
    <button className="primary" onClick={() => show("ipad")}>
      {L("Abrir en el iPad", "Open on iPad")} <ArrowRight />
    </button>
  );
  const help = (
    <a href="mailto:info@drawsports.app" className="text">
      <Mail />
      {L("Soporte", "Support")}
    </a>
  );
  const valid =
    d.pro && (!d.personalEnd || Date.parse(d.personalEnd) > Date.now());
  const access = club ? d.enabled && (admin ? d.seat !== false : true) : valid;
  const summary = (
    <article className="court">
      {badge(
        admin ? d.enabled : access,
        (admin ? d.enabled : access)
          ? L("Licencia activa", "Active license")
          : L("Sin acceso activo", "No active access"),
      )}
      <h2>
        {club ? "DrawSports · " + (admin ? "Club" : d.name) : "DrawSports"}
      </h2>
      <p>
        {admin ? d.seats + L(" licencias · ", " licenses · ") : ""}
        {L("Fin del periodo", "Period ends")} ·{" "}
        {date(club ? d.ends : d.personalEnd)}
      </p>
      {tab === "home" && club ? (
        <button className="text sp" onClick={() => go("plan")}>
          {plan} <ArrowRight />
        </button>
      ) : access ? (
        <div className="sp">{ipad}</div>
      ) : null}
    </article>
  );
  const products = d.products.map((p, i) => {
    const ok =
      ["active", "trialing"].includes(p.status) &&
      Date.parse(p.expires_at) > Date.now();
    return (
      <section className="summary sp" key={i}>
        <article className="court">
          {badge(
            ok,
            ok
              ? active
              : p.status === "past_due"
                ? L("Pago pendiente", "Payment overdue")
                : p.status === "canceled"
                  ? L("Cancelada", "Canceled")
                  : L("Caducada", "Expired"),
          )}
          <h2>{p.pack ? "Pack Pro + DrawSports" : "CutSports Pro"}</h2>
          <p>
            {p.pack
              ? L(
                  "Un contrato para Mac e iPad",
                  "One contract for Mac and iPad",
                )
              : "CutSports · Mac"}
          </p>
          {detail(L("Fin del periodo", "Period ends"), date(p.expires_at))}
          <div className="line sp">
            {p.pack && valid && ipad}
            <a className="btn" href="https://cutsports.app/">
              CutSports ↗
            </a>
          </div>
        </article>
        <article>
          <h2>{L("Facturación personal", "Personal billing")}</h2>
          <p>{email}</p>
          <p className="sp">
            {L(
              "Paddle puede mostrar otros contratos de esta cuenta. Selecciona",
              "Paddle may show other contracts for this account. Select",
            )}{" "}
            <strong>
              {p.pack ? "Pack Pro + DrawSports" : "CutSports Pro"}
            </strong>
            .
          </p>
          <a
            className="btn sp"
            href="https://customer-portal.paddle.com/cpl_01kwcymjcjwdzvhegba00q6pkg"
            target="_blank"
            rel="noreferrer"
          >
            {L("Acceder a Paddle", "Sign in to Paddle")} ↗
          </a>
        </article>
      </section>
    );
  });
  const team = (
    <>
      <section className="summary">
        {summary}
        <article>
          <div className="split">
            <h2>{L("Plazas", "Seats")}</h2>
            <strong>
              {used} / {d.seats} {L("en uso", "in use")}
            </strong>
          </div>
          <div className="bar">
            {Array.from({ length: d.seats }, (_, i) => (
              <div
                key={i}
                className={
                  i < used
                    ? "used"
                    : i < used + pending.length
                      ? "reserved"
                      : ""
                }
              />
            ))}
          </div>
          <div className="labels">
            {[used, pending.length, free].map((n, i) => (
              <span key={i}>
                <i
                  className="dot"
                  style={{ color: ["#dc373c", "#eeb55e", "#777988"][i] }}
                />
                <b>{n}</b>{" "}
                {
                  [
                    L("en uso", "in use"),
                    L(n === 1 ? "reservada" : "reservadas", "reserved"),
                    L(n === 1 ? "libre" : "libres", "free"),
                  ][i]
                }
              </span>
            ))}
          </div>
          <p className="help">
            {L(
              "Cada invitación reserva una plaza durante 7 días.",
              "Each invitation holds a seat for 7 days.",
            )}
          </p>
        </article>
      </section>
      <section className="box team">
        <div className="head split">
          <h2>{L("Cuerpo técnico", "Coaching staff")}</h2>
          <button className="text" onClick={() => show("rename")}>
            <Pencil />
            {rename}
          </button>
        </div>
        <div className="member caption">
          <span>{L("Miembro", "Member")}</span>
          <span>{L("Función", "Role")}</span>
          <span>{L("Acceso", "Access")}</span>
        </div>
        {[...staff, ...pending].map((m) => (
          <div className="member" key={m.id}>
            <div className="row">
              <div className={"avatar " + (m.owner ? "red" : "")}>
                {"until" in m ? <Mail /> : <UserRound />}
              </div>
              <div className="person">
                <strong>
                  {m.owner
                    ? L("Tú", "You")
                    : "until" in m
                      ? L("Invitación enviada", "Invitation sent")
                      : (m.email || "").split("@")[0]}
                </strong>
                <small>{m.email}</small>
              </div>
            </div>
            <span className="role">
              {m.owner
                ? L("Administrador", "Administrator")
                : L("Entrenador", "Coach")}
            </span>
            <div className="status">
              {"until" in m ? (
                badge(false, L("Pendiente", "Pending"))
              ) : m.seat ? (
                badge(d.enabled, d.enabled ? active : L("Inactivo", "Inactive"))
              ) : (
                <small>{L("Sin plaza", "No seat")}</small>
              )}
            </div>
            <button
              aria-label={L("Gestionar ", "Manage ") + m.email}
              className="icon"
              onClick={() => {
                pick(m);
                show("member");
              }}
            >
              <MoreHorizontal />
            </button>
          </div>
        ))}
      </section>
    </>
  );
  return (
    <div className="ds-area">
      <header>
        <div className="wrap split">
          <button className="brand" onClick={() => go("home")}>
            <img src="/account/logo.png" alt="" />
            DrawSports
          </button>
          <nav>
            {Object.entries(tabs).map(([k, v]) => (
              <button
                key={k}
                className={tab === k ? "on" : ""}
                onClick={() => go(k)}
              >
                {v}
              </button>
            ))}
          </nav>
          <div className="row">
            <div className="seg">
              {["es", "en"].map((l) => (
                <button
                  key={l}
                  className={locale === l ? "on" : ""}
                  onClick={() => location.assign("/" + l + "/dashboard#" + tab)}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              className="avatar red"
              aria-label={account}
              onClick={() => show("account")}
            >
              {email.slice(0, 2).toUpperCase()}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="split top">
          <div>
            <div className="eyebrow">
              {admin
                ? L("Administrador del club", "Club administrator")
                : club
                  ? L("Entrenador invitado", "Invited coach")
                  : account}
            </div>
            <h1>
              {tab === "home"
                ? club
                  ? d.name
                  : L("Mis productos", "My products")
                : tab === "software"
                  ? L("Mis productos", "My products")
                  : tabs[tab]}
            </h1>
            <p>
              {tab === "academy"
                ? L(
                    "12 microtutoriales para tu iPad",
                    "12 quick tutorials for your iPad",
                  )
                : tab === "home" && admin
                  ? L(
                      "Gestiona las plazas y el acceso de tu equipo.",
                      "Manage seats and access for your team.",
                    )
                  : email}
            </p>
          </div>
          {admin && tab === "home" && (
            <button
              className="primary"
              disabled={!free || !d.enabled}
              onClick={() => show("invite")}
            >
              <Plus />
              {!free ? L("Sin plazas libres", "No seats left") : invite}
            </button>
          )}
        </div>
        {tab === "academy" ? (
          lessons(12)
        ) : tab === "software" ? (
          products
        ) : tab === "plan" ? (
          <section className="summary">
            {summary}
            <article>
              <h2>
                {admin
                  ? L("Facturación del club", "Club billing")
                  : L("Acceso por invitación", "Invited access")}
              </h2>
              {detail(
                admin
                  ? L("Club", "Club")
                  : L("Correo de acceso", "Sign-in email"),
                admin ? d.name : email,
              )}
              {admin && d.billing ? (
                <>
                  <p>
                    {L(
                      "Selecciona el contrato de DrawSports del club en Paddle.",
                      "Select the club’s DrawSports contract in Paddle.",
                    )}
                  </p>
                  <ManageSubscription email={email} locale={locale} />
                </>
              ) : (
                <p>
                  {admin
                    ? L(
                        "Para consultas de facturación, contacta con soporte.",
                        "Contact support for billing enquiries.",
                      )
                    : L(
                        "Tu club gestiona esta plaza.",
                        "Your club manages this seat.",
                      )}
                </p>
              )}
            </article>
          </section>
        ) : admin ? (
          team
        ) : (
          <>
            {(!pack || club) &&
              (access ? (
                <section className="box court hero">
                  {badge(true, L("Licencia activa", "Active license"))}
                  <h2>
                    {L(
                      "Tu acceso a DrawSports está listo",
                      "Your DrawSports access is ready",
                    )}
                  </h2>
                  <p>
                    {L(
                      "Abre la app en tu iPad e inicia sesión con",
                      "Open the app on your iPad and sign in with",
                    )}{" "}
                    {email}
                  </p>
                  <div className="line">
                    {ipad}
                    {club && (
                      <button className="btn" onClick={() => go("plan")}>
                        {plan}
                      </button>
                    )}
                  </div>
                </section>
              ) : (
                summary
              ))}
            {!club && products}
            <div className="split section">
              <h2>{L("Primeros pasos", "Getting started")}</h2>
              <button className="text" onClick={() => go("academy")}>
                Academy <ArrowRight />
              </button>
            </div>
            {lessons(3)}
          </>
        )}
        <footer className="split">
          <span>DrawSports 5.0 · Basketouch</span>
          <div className="line">
            {help}
            <button onClick={() => show("account")}>{account}</button>
          </div>
        </footer>
      </main>
      <dialog
        ref={dialog}
        onClose={() => show("")}
        className={modal === "video" ? "player" : ""}
      >
        <div className="split">
          <h2>
            {modal === "video"
              ? topics[clip]
              : modal === "account"
                ? account
                : modal === "ipad"
                  ? "DrawSports · iPad"
                  : action}
          </h2>
          <button
            className="icon"
            aria-label={L("Cerrar", "Close")}
            onClick={() => show("")}
          >
            <X />
          </button>
        </div>
        {modal === "video" ? (
          <>
            <video
              key={film}
              controls
              playsInline
              autoPlay
              src={"https://drawsports.app/media/academy/" + film + ".mp4"}
            >
              <track
                kind="subtitles"
                src={"/account/" + film + ".vtt"}
                srcLang={locale}
                default
              />
            </video>
            <div className="split sp">
              <button disabled={!clip} onClick={() => play(clip - 1)}>
                {L("Anterior", "Previous")}
              </button>
              {clip + 1}/12
              <button disabled={clip === 11} onClick={() => play(clip + 1)}>
                {L("Siguiente", "Next")}
              </button>
            </div>
          </>
        ) : modal === "account" ? (
          <>
            <p>{email}</p>
            <LogoutButton locale={locale} />
          </>
        ) : modal === "ipad" ? (
          <>
            <img
              className="qr"
              src={"/account/ipad-" + lang + ".png"}
              alt="QR"
            />
            <a className="primary" href={store}>
              App Store ↗
            </a>
          </>
        ) : admin && modal ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = String(
                new FormData(e.currentTarget).get("entry") || "",
              ).trim();
              if (modal === "member" || val) save(val);
            }}
          >
            {modal === "member" ? (
              <p>
                {person?.email}{" "}
                {reserved
                  ? date(person?.until || null)
                  : L(
                      "Solo afecta a la plaza de este club.",
                      "Only the seat at this club is affected.",
                    )}
              </p>
            ) : (
              <label>
                {modal === "rename"
                  ? L("Nombre del club", "Club name")
                  : "Email"}
                <input
                  name="entry"
                  required
                  maxLength={modal === "rename" ? 80 : 254}
                  type={modal === "rename" ? "text" : "email"}
                  defaultValue={modal === "rename" ? d.name : ""}
                />
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <button
              disabled={
                busy ||
                (modal === "member" && !!person?.owner && !person.seat && !free)
              }
              className="primary"
            >
              {busy ? "…" : modal === "rename" ? L("Guardar", "Save") : action}
            </button>
          </form>
        ) : null}
      </dialog>
    </div>
  );
}
