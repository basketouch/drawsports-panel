"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type Widget = {
  render: (node: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

export function PanelCheck({ english, onToken }: { english: boolean; onToken: (value: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ready || !box.current) return;
    const widget = (window as Window & { turnstile?: Widget }).turnstile;
    if (!widget) { setFailed(true); return; }
    let active = true;
    try {
      const id = widget.render(box.current, {
        sitekey: "0x4AAAAAAHLWnFrNHlW1uwz6",
        action: "panel_login", language: english ? "en" : "es", theme: "dark",
        size: box.current.clientWidth < 300 ? "compact" : "flexible",
        callback: (token: string) => { if (active) { setFailed(false); onToken(token); } },
        "expired-callback": () => { if (active) onToken(""); },
        "error-callback": () => { if (active) { onToken(""); setFailed(true); } },
        "timeout-callback": () => { if (active) onToken(""); },
      });
      return () => { active = false; widget.remove(id); };
    } catch { setFailed(true); }
  }, [ready, english, onToken]);

  return (
    <div className="mb-4">
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)} onError={() => setFailed(true)} />
      <div ref={box} className="flex justify-center" />
      {failed && <p role="alert" className="text-sm text-center text-white">
        {english ? "Cloudflare could not verify your browser. " : "Cloudflare no ha podido verificar tu navegador. "}
        <button type="button" className="underline" onClick={() => window.location.reload()}>
          {english ? "Reload" : "Recargar"}
        </button>
      </p>}
    </div>
  );
}
