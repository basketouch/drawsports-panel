import { redirect } from "next/navigation";
import { createClient } from "@/supabase/server";
import { CheckCircle, XCircle, Calendar, Download, Mail, Zap, Users } from "lucide-react";
import { LogoutButton } from "./LogoutButton";
import { DashboardHeaderActions } from "./DashboardHeaderActions";
import { ManageSubscription } from "./ManageSubscription";
import { ManageTeam } from "./ManageTeam";
import { SetupTeamName } from "./SetupTeamName";
import { EditableTeamName } from "./EditableTeamName";
import Link from "next/link";
import Image from "next/image";
import { translations, type Locale } from "@/lib/translations";
import { toPublicLocale } from "@/lib/public-locale";
import { getDrawSportsPlansHref } from "@/lib/drawsports-links";
import { PADDLE_PLANS, getPaddleCheckoutUrl } from "@/lib/paddle";

function formatDate(date: Date, locale: string): string {
  if (typeof date?.getTime !== "function" || Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(locale === "es" ? "es-ES" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function parseDate(value: string | null | undefined): Date | null {
  if (value == null || typeof value !== "string" || !value.trim()) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysBetween(from: Date, to: Date): number {
  const diff = to.getTime() - from.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

// Evitar caché: siempre datos frescos tras el pago (webhook de Paddle)
export const dynamic = "force-dynamic";
// Forzar Node.js (evita problemas con cookies/Edge en producción)
export const runtime = "nodejs";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  try {
    const { locale } = await params;
    const publicLocale = toPublicLocale(locale);
    const safeLocale = (publicLocale === "en" ? "en" : "es") as Locale;
    const t = translations[safeLocale] ?? translations.es;

    const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/login`);
  }

  // Consulta con fallback: si organization_id/organization_role no existen (migraciones no aplicadas), usa columnas base
  let profile: { email?: string; is_pro?: boolean; subscription_start?: string | null; subscription_end?: string | null; organization_id?: string | null; organization_role?: string | null } | null = null;
  let profileError: { message?: string } | null = null;

  const fullSelect = await supabase
    .from("profiles")
    .select("email, is_pro, subscription_start, subscription_end, organization_id, organization_role")
    .eq("id", user.id)
    .maybeSingle();

  if (fullSelect.error) {
    // Fallback: columnas org pueden no existir si migraciones no aplicadas
    const baseSelect = await supabase
      .from("profiles")
      .select("email, is_pro, subscription_start, subscription_end")
      .eq("id", user.id)
      .maybeSingle();
    profile = baseSelect.data;
    profileError = baseSelect.error;
  } else {
    profile = fullSelect.data;
    profileError = fullSelect.error;
  }

  let org: { seats_limit: number; name: string; subscription_start?: string | null; subscription_end?: string | null } | null = null;
  let orgMembers: { id: string; email: string; organization_role: string; consumes_seat?: boolean }[] = [];
  let orgInvites: { id: string; email: string }[] = [];
  let orgName: string | null = null;

  const isOwner = profile?.organization_role === "owner";
  const isMember = profile?.organization_role === "member";

  if (profile?.organization_id) {
    try {
      const { data: orgData } = await supabase
        .from("organizations")
        .select("seats_limit, name, subscription_start, subscription_end")
        .eq("id", profile.organization_id)
        .maybeSingle();
      orgName = orgData?.name ?? null;

      org = orgData
        ? { seats_limit: orgData.seats_limit, name: orgData.name ?? "Mi equipo", subscription_start: orgData.subscription_start, subscription_end: orgData.subscription_end }
        : null;

      let membersData: { id: string; email: string; organization_role: string; consumes_seat?: boolean }[] = [];
      const membersResFull = await supabase
        .from("profiles")
        .select("id, email, organization_role, consumes_seat")
        .eq("organization_id", profile.organization_id);
      if (!membersResFull.error) {
        membersData = membersResFull.data ?? [];
      } else {
        const fallback = await supabase
          .from("profiles")
          .select("id, email, organization_role")
          .eq("organization_id", profile.organization_id);
        if (!fallback.error) membersData = fallback.data ?? []; else org=null;
      }
      if (membersData.length > 0) {
        orgMembers = membersData.map((m) => ({
          id: m.id,
          email: m.email ?? "",
          organization_role: m.organization_role ?? "member",
          consumes_seat: m.consumes_seat ?? true,
        }));
      }

      if (isOwner) {
        const { data: invitesData, error: inviteReadError } = await supabase
          .from("organization_invites")
          .select("id, email")
          .eq("organization_id", profile.organization_id)
          .eq("status", "pending")
          .or("expires_at.is.null,expires_at.gt."+new Date().toISOString());
        if(inviteReadError) org=null;
        orgInvites = (invitesData ?? []).map((i) => ({ id: i.id, email: i.email ?? "" }));
      }
    } catch (orgErr) {
      org=null;
      console.error("[Dashboard] org fetch error:", orgErr);
    }
  }

  if (profileError) {
    console.error("[Dashboard] profiles fetch error:", profileError);
  }

  const email = profile?.email ?? user.email ?? "";
  const isPro = profile?.is_pro ?? false;
  const subscriptionStart = parseDate(profile?.subscription_start ?? undefined);
  const subscriptionEnd = parseDate(profile?.subscription_end ?? undefined);

  const today = new Date();
  const orgSubscriptionEnd = parseDate(org?.subscription_end ?? undefined);
  const orgSubscriptionStart = parseDate(org?.subscription_start ?? undefined);
  const effectiveStart = subscriptionStart || orgSubscriptionStart;
  const effectiveEnd = subscriptionEnd || orgSubscriptionEnd;

  // Tiene suscripción activa: is_pro O tiene org (pagó) y no está expirada
  const hasActiveSubscription =
    isPro ||
    (!!profile?.organization_id && (!effectiveEnd || effectiveEnd > today));

  const daysLeft =
    effectiveEnd && hasActiveSubscription && !Number.isNaN(effectiveEnd.getTime())
      ? Math.max(0, daysBetween(today, effectiveEnd))
      : 0;
  const isExpired = effectiveEnd ? today > effectiveEnd : false;

  return (
    <div className="min-h-screen bg-drawsports-bg-dark">
      <header className="site-header">
        <div className="site-container-wide max-w-4xl">
          <Link href={`/${locale}/dashboard`} className="site-brand">
            <Image
              src="/imagenes/logo-header.webp"
              alt="DrawSports"
              width={40}
              height={40}
              className="site-brand-logo"
            />
            <span>{t["dashboard.title"]}</span>
          </Link>
          <div className="site-nav">
            <DashboardHeaderActions locale={publicLocale} />
            <LogoutButton locale={safeLocale} />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Primera vez tras pago: pedir nombre del equipo */}
        {hasActiveSubscription && isOwner && profile?.organization_id && (orgName === "Mi equipo" || !orgName?.trim()) && (
          <SetupTeamName
            orgId={profile.organization_id}
            locale={safeLocale}
            t={t}
          />
        )}

        {/* Resumen de estado */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            {hasActiveSubscription && !isExpired ? (
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-drawsports-primary/20 border border-drawsports-primary/40 text-drawsports-primary font-bold text-sm">
                <CheckCircle className="w-4 h-4" />
                {t["dashboard.pro.active"]}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/20 text-drawsports-text-muted font-medium text-sm">
                <XCircle className="w-4 h-4" />
                {t["dashboard.pro.inactive"]}
              </span>
            )}
            <span className="text-drawsports-text-muted text-sm">{email}</span>
          </div>
        </div>

        {/* Grid de cards: Plan, Equipo, Fechas - siempre 3 columnas para que se vea el espacio del equipo */}
        <div className="grid gap-6 mb-8 md:grid-cols-3">
          {/* Plan */}
          <div className="bg-drawsports-bg-card rounded-2xl border border-white/5 shadow-drawsports-card p-6 min-h-[180px] flex flex-col">
            <h3 className="text-drawsports-text-muted text-sm font-medium uppercase tracking-wider mb-4">
              {t["dashboard.plan"]}
            </h3>
            <p className="text-xl font-bold text-white">DrawSports PRO</p>
            <p className="text-drawsports-text-muted text-sm mt-1 flex-1">
              {hasActiveSubscription ? t["dashboard.pro.desc"] : t["dashboard.pro.desc.inactive"]}
            </p>
          </div>

          {/* Equipo - siempre visible: con datos si tiene org, placeholder si no */}
          <div className="bg-drawsports-bg-card rounded-2xl border border-white/5 shadow-drawsports-card p-6 min-h-[180px] flex flex-col">
            <h3 className="text-drawsports-text-muted text-sm font-medium uppercase tracking-wider mb-4">
              {t["dashboard.team"]}
            </h3>
            {hasActiveSubscription && profile?.organization_id ? (
              <EditableTeamName
                orgId={profile.organization_id}
                orgName={orgName || org?.name || "Mi equipo"}
                canManage={isOwner}
                locale={safeLocale}
                t={t}
              />
            ) : (
              <div className="flex-1">
                <p className="text-drawsports-text-muted text-sm">{t["dashboard.team.noTeam"]}</p>
                <p className="text-drawsports-text-muted text-xs mt-2">{t["dashboard.team.choosePlan"]}</p>
              </div>
            )}
          </div>

          {/* Fechas - siempre visible, con datos que tengamos */}
          <div className="bg-drawsports-bg-card rounded-2xl border border-white/5 shadow-drawsports-card p-6 min-h-[180px] flex flex-col">
            <h3 className="text-drawsports-text-muted text-sm font-medium uppercase tracking-wider mb-4">
              {t["dashboard.dates"]}
            </h3>
            <div className="space-y-4">
              {effectiveStart && (
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-drawsports-primary flex-shrink-0" />
                  <div>
                    <p className="text-drawsports-text-muted text-xs">{t["dashboard.purchase"]}</p>
                    <p className="text-white font-medium">{formatDate(effectiveStart, safeLocale)}</p>
                  </div>
                </div>
              )}
              {effectiveEnd && (
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-drawsports-primary flex-shrink-0" />
                  <div>
                    <p className="text-drawsports-text-muted text-xs">{t["dashboard.end"]}</p>
                    <p className="text-white font-medium">{formatDate(effectiveEnd, safeLocale)}</p>
                    <p className="text-drawsports-primary text-sm font-medium mt-1">
                      {isExpired
                        ? t["dashboard.expired"]
                        : daysLeft === 0
                          ? t["dashboard.expiresToday"]
                          : `${daysLeft} ${t["dashboard.daysLeft"]}`}
                    </p>
                  </div>
                </div>
              )}
              {hasActiveSubscription && !effectiveStart && !effectiveEnd && (
                <p className="text-drawsports-primary text-sm font-medium">
                  {t["dashboard.licenseActive"]}
                </p>
              )}
              {!hasActiveSubscription && !effectiveStart && !effectiveEnd && (
                <p className="text-drawsports-text-muted text-sm">—</p>
              )}
            </div>
            {/* Solo el propietario paga; un miembro invitado no tiene nada que gestionar. */}
            {!isMember && (
              <div className="mt-auto pt-5">
                <ManageSubscription email={email} locale={safeLocale} />
              </div>
            )}
          </div>
        </div>

        {/* Equipo: owner gestiona; member solo ve (sin invites, sin remove) */}
        {profile?.organization_id && !org && <p role="alert">
          {safeLocale==="en" ? "We could not confirm your club’s licenses. Refresh before managing seats." : "No se pudieron comprobar las licencias del club. Actualiza la página antes de gestionar plazas."}
        </p>}
        {org && profile?.organization_id ? (
          <ManageTeam
            orgId={profile.organization_id}
            seatsLimit={org.seats_limit}
            members={orgMembers}
            invites={orgInvites}
            currentUserId={user.id}
            canManage={isOwner}
            locale={safeLocale}
            t={t}
          />
        ) : !profile?.organization_id && !profileError && !isMember && !hasActiveSubscription ? (
          <div className="bg-drawsports-bg-card rounded-2xl border border-white/5 shadow-drawsports-card p-6 mb-8">
            <h3 className="text-drawsports-text-muted text-sm font-medium uppercase tracking-wider mb-2 flex items-center gap-2">
              <Users className="w-4 h-4" />
              {t["dashboard.manageTeam"]}
            </h3>
            <p className="text-drawsports-text-muted text-sm mb-4">
              {t["dashboard.team.choosePlan"]}
            </p>
            <p className="text-white text-sm">{t["dashboard.choosePlan"]} ↓</p>
          </div>
        ) : null}

        {/* Planes de compra - solo para usuarios sin suscripción activa (members no compran) */}
        {!profile?.organization_id && !profileError && !isMember && !hasActiveSubscription && (
          <div className="bg-drawsports-bg-card rounded-2xl border border-white/5 shadow-drawsports-card p-6 mb-8">
            <h3 className="text-drawsports-text-muted text-sm font-medium uppercase tracking-wider mb-4">
              {t["dashboard.choosePlan"]}
            </h3>
            {/* Paddle (nuevo): pack Mac + iPad con la misma cuenta */}
            <div className="grid gap-4 mb-6">
              {PADDLE_PLANS.map((p) => (
                <a
                  key={p.plan}
                  href={getPaddleCheckoutUrl(p.plan, email, safeLocale)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block p-5 rounded-xl border transition-all duration-200 text-center ${
                    p.plan === "pack"
                      ? "border-drawsports-primary shadow-drawsports-glow"
                      : "border-white/10 hover:border-drawsports-primary hover:shadow-drawsports-glow"
                  }`}
                >
                  <p className="text-white font-bold text-xl">{t[p.labelKey]}</p>
                  <p className="text-drawsports-text-muted text-xs mt-1">{t[p.descKey]}</p>
                  <p className="text-drawsports-primary font-bold text-lg mt-2">
                    {p.price}/{t["dashboard.periodYear"]}
                  </p>
                  <p className="text-drawsports-primary text-sm font-medium mt-3">
                    {t["dashboard.buyPlan"]} →
                  </p>
                </a>
              ))}
            </div>
            <div className="rounded-xl border border-white/10 p-5">
              <p className="text-white font-medium">{t["dashboard.team.title"]}</p>
              <p className="text-drawsports-text-muted text-sm mt-1">
                {t["dashboard.team.lead"]}
              </p>
              <a
                href={getDrawSportsPlansHref(safeLocale, email)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-3 text-drawsports-primary text-sm font-medium hover:underline"
              >
                {t["dashboard.team.cta"]} →
              </a>
            </div>
          </div>
        )}

        {/* Qué incluye */}
        <div className="bg-drawsports-bg-card rounded-2xl border border-white/5 shadow-drawsports-card p-6 mb-8">
          <h3 className="text-drawsports-text-muted text-sm font-medium uppercase tracking-wider mb-4">
            {t["dashboard.whatsIncluded"]}
          </h3>
          <ul className="space-y-3">
            <li className="flex items-center gap-3 text-white">
              <Zap className="w-5 h-5 text-drawsports-primary flex-shrink-0" />
              {t["dashboard.feature1"]}
            </li>
            <li className="flex items-center gap-3 text-white">
              <Zap className="w-5 h-5 text-drawsports-primary flex-shrink-0" />
              {t["dashboard.feature2"]}
            </li>
            <li className="flex items-center gap-3 text-white">
              <Zap className="w-5 h-5 text-drawsports-primary flex-shrink-0" />
              {t["dashboard.feature3"]}
            </li>
          </ul>
        </div>

        {/* Acciones */}
        <div className="flex flex-wrap gap-4 justify-center">
          <a
            href="https://apps.apple.com/es/app/drawsports/id6756434573"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-btn bg-drawsports-primary text-white font-bold shadow-drawsports-glow hover:shadow-drawsports-glow transition-all duration-200"
          >
            <Download className="w-5 h-5" />
            {t["dashboard.download"]}
          </a>
          <a
            href="mailto:help@basketouch.com"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-btn border border-white/20 text-drawsports-text-muted font-medium hover:border-drawsports-primary hover:text-white transition-all duration-200"
          >
            <Mail className="w-5 h-5" />
            {t["dashboard.support"]}
          </a>
        </div>

        {!hasActiveSubscription && (
          <div className="mt-6 p-4 rounded-xl bg-drawsports-primary/10 border border-drawsports-primary/30">
            <p className="text-sm text-white">
              {t["dashboard.paid.hint"]}{" "}
              <a
                href="mailto:help@basketouch.com"
                className="font-bold text-drawsports-primary hover:underline"
              >
                help@basketouch.com
              </a>
            </p>
          </div>
        )}
      </main>

      <footer className="max-w-4xl mx-auto px-4 py-10 text-center text-drawsports-text-muted text-sm border-t border-white/5">
        {t.footer}
      </footer>
    </div>
  );
  } catch (err) {
    // Next.js redirect() y notFound() lanzan errores que no debemos capturar ni loguear
    const digest = String((err as Error & { digest?: string })?.digest ?? "");
    const isRedirect = digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_NOT_FOUND");
    if (isRedirect) throw err;
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("[Dashboard] Server Component error:", err);
    // Mostrar error real si es de configuración (env vars, Supabase) o si DEBUG está activo
    const isConfigError = /missing|supabase|NEXT_PUBLIC|env|variable|relation|does not exist/i.test(errMsg);
    const showDetails = isConfigError || process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_DEBUG_ERRORS === "1";
    const hint = isConfigError && /missing|supabase|NEXT_PUBLIC/i.test(errMsg)
      ? "Añade NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en Vercel → Settings → Environment Variables."
      : isConfigError && /relation|does not exist/i.test(errMsg)
        ? "Ejecuta las migraciones de supabase/migrations/ en Supabase (SQL Editor)."
        : null;
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#1a0f0f] p-8">
        <h1 className="text-2xl font-bold text-white mb-4">Error al cargar el panel</h1>
        <p className="text-drawsports-text-muted text-center max-w-md mb-2">
          Ha ocurrido un error. Por favor, recarga la página o intenta más tarde.
        </p>
        {showDetails && (
          <p className="text-drawsports-primary/80 text-sm font-mono max-w-lg break-all mb-4 whitespace-pre-wrap bg-black/30 px-4 py-3 rounded-xl">
            {errMsg}
          </p>
        )}
        {hint && (
          <p className="text-drawsports-primary/90 text-sm max-w-lg text-center mb-6">
            {hint}
          </p>
        )}
        <a
          href="/es/dashboard"
          className="px-6 py-3 rounded-[50px] bg-drawsports-primary text-white font-bold shadow-drawsports-glow hover:opacity-90"
        >
          Reintentar
        </a>
      </div>
    );
  }
}
