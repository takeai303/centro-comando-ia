import { redirect } from "next/navigation";

// A etapa "Para Aprovar" foi removida: as ações da IA são executadas direto.
export default function Page() {
  redirect("/");
}
