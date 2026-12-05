import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scala AI · Centro de Comando",
  description: "Atendimento com IA, CRM, agenda e finanças para clínicas",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Tema salvo em cookie para não "piscar" ao carregar. Padrão: claro.
  const jar = await cookies();
  const theme = jar.get("theme")?.value === "dark" ? "dark" : "light";
  // Menu lateral: "light" (branco, padrão no tema claro) ou "dark" (azul escuro)
  const sidebar = jar.get("sidebar")?.value === "dark" ? "dark" : "light";
  return (
    <html lang="pt-BR" data-theme={theme} data-sidebar={sidebar}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
