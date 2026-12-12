import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scala AI · Centro de Comando",
  description: "Atendimento com IA, CRM, agenda e finanças para empresas",
  appleWebApp: { capable: true, title: "Scala AI", statusBarStyle: "black-translucent" },
  icons: { apple: "/icon.png" },
};
export const viewport = { themeColor: "#141414", width: "device-width", initialScale: 1, viewportFit: "cover" as const, interactiveWidget: "resizes-content" as const };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Tema salvo em cookie para não "piscar" ao carregar. Padrão: claro.
  const jar = await cookies();
  // Tema Black Batman (preto estilo Obsidian) usa a base do tema escuro
  const black = jar.get("black")?.value === "1";
  // Tema Roxo Neon (estilo Logzz)
  const roxo = jar.get("black")?.value === "roxo";
  const theme = black || roxo || jar.get("theme")?.value === "dark" ? "dark" : "light";
  // Menu lateral: "light" (branco, padrão no tema claro) ou "dark" (azul escuro)
  const sidebar = jar.get("sidebar")?.value === "dark" ? "dark" : "light";
  return (
    <html lang="pt-BR" data-theme={theme} data-sidebar={sidebar} data-black={black ? "1" : roxo ? "roxo" : undefined}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
