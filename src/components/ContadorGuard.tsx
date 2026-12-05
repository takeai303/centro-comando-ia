"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

// Perfil Contador: só acessa o relatório contábil e as telas financeiras (somente leitura)
const ALLOWED = ["/contabil", "/financeiro", "/escritorio"];
const VENDEDOR = ["/vendedor", "/escritorio"];
export function ContadorGuard({ role = "contador" }: { role?: "contador" | "vendedor" }) {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    const list = role === "vendedor" ? VENDEDOR : ALLOWED;
    if (!list.some((p) => path === p || path.startsWith(p + "/"))) router.replace(role === "vendedor" ? "/vendedor" : "/contabil");
  }, [path, router, role]);
  return null;
}
