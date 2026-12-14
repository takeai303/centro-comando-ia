import { api } from "@/lib/api";
import { BETA_LABEL, BETA_TEXT, metaBetaFor } from "@/lib/beta";

export const dynamic = "force-dynamic";

// Funções em liberação pela Meta para esta conta (postar no Instagram e criar campanhas)
export const GET = api(async () => ({ meta: await metaBetaFor(), label: BETA_LABEL, text: BETA_TEXT }));
