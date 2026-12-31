import { createClient } from "@supabase/supabase-js";

const host = "panel.drawsports.app";
const origin = "https://" + host;
const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (request.headers.get("origin") !== origin || new URL(request.url).hostname !== host) return reply(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
      Number(request.headers.get("content-length")) > 4096) return reply(400);
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400);
  const { token, locale } = body;
  if (typeof token !== "string" || !token.trim() || token.length > 2048) return reply(403);
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return reply(503);

  try {
    const verification = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000),
      body: new URLSearchParams({ secret, response: token }),
    });
    if (!verification.ok) return reply(503);
    const result = await verification.json();
    if (result.success !== true || result.action !== "panel_login" || result.hostname !== host) return reply(403);

    // OTP verification stays in the browser. The panel must never create users.
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(10000), cache: "no-store" }) },
    });
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: origin + (locale === "en" ? "/en/login" : "/es/login") },
    });
    if (error?.status === 429) return reply(429);
    if (error && !["signup_disabled", "user_not_found", "otp_disabled"].includes(error.code ?? "")) return reply(503);
    return reply(204);
  } catch {
    return reply(503);
  }
}
