import type { NextConfig } from "next";

// Fora da Netlify (ex.: Railway), os endereços antigos /.netlify/functions/<nome> continuam funcionando:
// cada um aponta para a rota do painel que a função da Netlify chamava.
const NETLIFY_FN: Record<string, string> = {
  "asaas-webhook": "/api/webhooks/asaas",
  "asaas-buy-addon-whatsapp": "/api/whatsapp/addon",
  "asaas-create-subscription": "/api/sites/subscribe",
  "asaas-upgrade-plan": "/api/billing/upgrade",
  "brevo-send-email": "/api/marketing/send",
  "comtele-send-sms": "/api/sms/send",
  "external-sales-webhook": "/api/webhooks/external-sales",
  "google-places-search": "/api/places/search",
  "manychat-webhook": "/api/webhooks/manychat",
};

const nextConfig: NextConfig = {
  serverExternalPackages: ["imapflow", "mailparser", "nodemailer", "pg"],
  eslint: { ignoreDuringBuilds: true },
  images: { unoptimized: true },
  async rewrites() {
    if (process.env.NETLIFY === "true") return []; // na Netlify, as próprias funções atendem esses endereços
    return Object.entries(NETLIFY_FN).map(([fn, dest]) => ({ source: `/.netlify/functions/${fn}`, destination: dest }));
  },
};

export default nextConfig;
