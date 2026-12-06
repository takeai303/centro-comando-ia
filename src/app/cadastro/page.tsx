import { redirect } from "next/navigation";

// O cadastro agora é feito pelos planos oficiais (Essencial, Negócio, Empresa e Agência)
export default async function Cadastro({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  if (sp.setor) q.set("setor", sp.setor);
  redirect(`/planos${q.size ? `?${q}` : ""}`);
}
