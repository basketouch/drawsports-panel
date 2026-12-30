import { redirect } from "next/navigation";
import { createClient } from "@/supabase/server";
import Area from "./Area";
import { LogoutButton } from "./LogoutButton";
import "./area.css";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export default async function Dashboard({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale === "en" ? "en" : "es";
  const db = await createClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) redirect("/" + locale + "/login");
  const result = await db.rpc("ds_my_area");
  if (result.error || !result.data || result.data.email !== user.email)
    return (
      <main className="ds-area">
        <article className="wrap">
          <h1>
            {locale === "en"
              ? "Unable to verify your access"
              : "No hemos podido verificar tu acceso"}
          </h1>
          <a className="btn" href="">
            {locale === "en" ? "Retry" : "Reintentar"}
          </a>{" "}
          <LogoutButton locale={locale} />
        </article>
      </main>
    );
  return <Area key={user.id + locale} data={result.data} locale={locale} />;
}
