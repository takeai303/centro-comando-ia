import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Centro de Comando IA · DRB Global Tech",
  description: "Tráfego pago, financeiro, e-mails e agenda operados por IA",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
