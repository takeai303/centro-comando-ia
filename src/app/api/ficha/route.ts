import { api, body } from "@/lib/api";
import { QUESTIONS, getProfile, saveProfile } from "@/lib/business-profile";

export const dynamic = "force-dynamic";

// Ficha do Negócio (as 5 perguntas do Thiago)
export const GET = api(async () => ({ questions: QUESTIONS, profile: await getProfile() }));
export const POST = api(async (req) => saveProfile(await body<Record<string, unknown>>(req)));
