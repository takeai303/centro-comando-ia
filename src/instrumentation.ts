// Agendador interno para servidores comuns (Railway, VPS): substitui as funções agendadas da Netlify.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && (process.env.INTERNAL_CRON === "1" || (Boolean(process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID) && process.env.INTERNAL_CRON !== "0"))) {
    const { startInternalCron } = await import("./lib/internal-cron");
    startInternalCron();
  }
}
