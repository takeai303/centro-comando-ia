import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Centro de Comando IA · DRB Global Tech",
  description: "Atendimento com IA, CRM, agenda e finanças para clínicas",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Tema salvo em cookie para não "piscar" ao carregar. Padrão: claro.
  const theme = (await cookies()).get("theme")?.value === "dark" ? "dark" : "light";
  return (
    <html lang="pt-BR" data-theme={theme}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
