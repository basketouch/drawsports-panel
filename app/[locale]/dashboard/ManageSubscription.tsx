"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { type Locale } from "@/lib/translations";

import { createClient } from "@/supabase/client";

export function ManageSubscription({
  email,
  locale,
}: {
  email: string;
  locale: Locale;
}) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t =
    locale === "en"
      ? {
          boton: "Manage subscription",
          abriendo: "Opening…",
          ayuda: "Invoices, payment method and cancellation, in Paddle.",
          sinCompra:
            "We can't find a purchase with this email. If you bought on the App Store, manage it from your Apple account.",
          session: "Sign in again to manage billing.",
          support: "We need to verify your billing account. Please contact help@basketouch.com.",
          fallo: "Could not open the portal. Try again in a moment.",
        }
      : {
          boton: "Gestionar suscripción",
          abriendo: "Abriendo…",
          ayuda: "Facturas, método de pago y cancelación, en Paddle.",
          sinCompra:
            "No encontramos ninguna compra con este email. Si compraste en la App Store, gestiónala desde tu cuenta de Apple.",
          session: "Vuelve a iniciar sesión para gestionar la facturación.",
          support: "Necesitamos verificar tu cuenta de facturación. Contacta con help@basketouch.com.",
          fallo: "No se pudo abrir el portal. Inténtalo de nuevo en un momento.",
        };

  async function abrirPortal() {
    setError(null);
    setCargando(true);
    try {
      const { data: { session }, error: sessionError } = await createClient().auth.getSession();
      if (sessionError || !session || session.user.email?.toLowerCase() !== email.trim().toLowerCase()) {
        setError(t.session);
        return;
      }
      const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
      const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
      const respuesta = await fetch(`${base}/functions/v1/drawsports-billing`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: clave,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: "{}",
        cache: "no-store",
        redirect: "error",
      });
      const datos = await respuesta.json().catch(() => null);

      if (respuesta.status === 401 || respuesta.status === 409) {
        setError(respuesta.status === 401 ? t.session : t.support);
        return;
      }
      if (respuesta.status === 403) {
        setError(t.sinCompra);
        return;
      }
      if (!respuesta.ok || !datos?.url) {
        setError(t.fallo);
        return;
      }
      const portal = new URL(datos.url);
      if (!["https://customer-portal.paddle.com", "https://sandbox-customer-portal.paddle.com"].includes(portal.origin)) {
        setError(t.fallo);
        return;
      }
      window.location.assign(portal.href);
    } catch {
      setError(t.fallo);
    } finally {
      setCargando(false);
    }
  }

  return (
    <div>
      <button
        onClick={abrirPortal}
        disabled={cargando}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-btn border border-white/20 text-drawsports-text-muted font-medium hover:border-drawsports-primary hover:text-white hover:shadow-drawsports-glow disabled:opacity-50 transition-all duration-200"
      >
        <CreditCard className="w-4 h-4" />
        {cargando ? t.abriendo : t.boton}
      </button>
      <p className="text-drawsports-text-muted text-xs mt-2">{t.ayuda}</p>
      {error && <p role="alert" className="text-drawsports-primary text-sm mt-2">{error}</p>}
    </div>
  );
}
