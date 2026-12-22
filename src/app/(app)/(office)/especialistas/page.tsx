import { redirect } from "next/navigation";

// O Time de Especialistas agora fica dentro do Escritório Virtual
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  redirect(`/escritorio${sp.e ? `?e=${encodeURIComponent(sp.e)}` : ""}#especialistas`);
}
