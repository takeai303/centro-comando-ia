import { api, body } from "@/lib/api";
import { deleteClient, updateClient, type ClientInput } from "@/lib/admin";

export const PATCH = api(async (req, ctx) => updateClient((await ctx.params).id, await body<ClientInput>(req)), { superAdmin: true });
export const DELETE = api(async (_req, ctx) => deleteClient((await ctx.params).id), { superAdmin: true });
