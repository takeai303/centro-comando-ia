// Agendador interno para servidores comuns (Railway, VPS): substitui as funções agendadas da Netlify.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.INTERNAL_CRON === "1") {
    const { startInternalCron } = await import("./lib/internal-cron");
    startInternalCron();
  }
}
