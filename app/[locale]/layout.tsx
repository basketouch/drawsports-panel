import { notFound } from "next/navigation";
import { type Locale } from "@/lib/translations";

const locales: Locale[] = ["es", "en"];

// Evitar pre-render estático que puede causar sesión vacía en dashboard
export const dynamic = "force-dynamic";

export async function generateMetadata({params}: {params: Promise<{locale: string}>}) {
  const { locale } = await params;
  return locale === "en"
    ? { title: "DrawSports · License dashboard", description: "Manage your DrawSports licenses" }
    : { title: "DrawSports · Panel de licencias", description: "Gestiona tus licencias de DrawSports" };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) notFound();

  return <div lang={locale} style={{display:"contents"}}>{children}</div>;
}
