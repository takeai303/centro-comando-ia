import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Scala AI · Centro de Comando",
  description: "Atendimento com IA, CRM, agenda e finanças para empresas",
  appleWebApp: { capable: true, title: "Scala AI", statusBarStyle: "black" },
  icons: { apple: "/icon.png" },
};
export const viewport = { themeColor: "#141414", width: "device-width", initialScale: 1, viewportFit: "cover" as const, interactiveWidget: "resizes-content" as const };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Tema salvo em cookie para não "piscar" ao carregar. Padrão: claro.
  const jar = await cookies();
  // Só dois temas: Branco e Black (quem estava no escuro, Batman ou Roxo passa para o Black)
  const black = ["1", "roxo"].includes(jar.get("black")?.value ?? "") || jar.get("theme")?.value === "dark";
  const theme = black ? "dark" : "light";
  return (
    <html lang="pt-BR" data-theme={theme} data-sidebar="light" data-black={black ? "1" : undefined}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
