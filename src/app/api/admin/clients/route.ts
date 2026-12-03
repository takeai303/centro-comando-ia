import { api, body } from "@/lib/api";
import { createClient, listClients, type ClientInput } from "@/lib/admin";

export const dynamic = "force-dynamic";

export const GET = api(async () => listClients(), { superAdmin: true });
export const POST = api(async (req) => createClient(await body<ClientInput>(req)), { superAdmin: true });
