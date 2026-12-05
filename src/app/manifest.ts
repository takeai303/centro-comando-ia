import type { MetadataRoute } from "next";

// App instalável (tela inicial do celular, tablet ou PC) — recebe os avisos de venda com som
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Scala AI · Centro de Comando",
    short_name: "Scala AI",
    description: "Atendimento com IA, CRM, vendas e finanças",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#141414",
    theme_color: "#141414",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
    ],
  };
}
