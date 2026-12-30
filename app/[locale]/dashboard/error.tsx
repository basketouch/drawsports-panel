"use client";

import { useParams } from "next/navigation";
import { useEffect } from "react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const en = useParams()?.locale === "en";
  useEffect(() => {
    console.error("[Dashboard] Error:", error.message, "Digest:", error.digest);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#1a0f0f] p-8">
      <h1 className="text-2xl font-bold text-white mb-4">
        {en ? "Unable to load the dashboard" : "Error al cargar el panel"}
      </h1>
      <p className="text-drawsports-text-muted text-center max-w-md mb-6">
        {en
          ? "Please refresh or try again later."
          : "Recarga la página o vuelve a intentarlo más tarde."}
      </p>
      <button
        onClick={() => reset()}
        className="px-6 py-3 rounded-[50px] bg-drawsports-primary text-white font-bold shadow-drawsports-glow hover:opacity-90 transition-opacity"
      >
        {en ? "Retry" : "Reintentar"}
      </button>
    </div>
  );
}
