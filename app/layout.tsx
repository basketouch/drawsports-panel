import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DrawSports - Panel de licencias",
  description: "Gestiona tu licencia DrawSports",
  icons: {
    icon: "/imagenes/logo.png",
    apple: "/imagenes/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
