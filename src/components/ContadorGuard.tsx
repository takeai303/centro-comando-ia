"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

// Perfil Contador: só acessa o relatório contábil e as telas financeiras (somente leitura)
const ALLOWED = ["/contabil", "/financeiro", "/escritorio"];
const VENDEDOR = ["/vendedor", "/escritorio"];
export function ContadorGuard({ role = "contador", children }: { role?: "contador" | "vendedor"; children?: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const list = role === "vendedor" ? VENDEDOR : ALLOWED;
  const allowed = list.some((p) => path === p || path.startsWith(p + "/"));
  useEffect(() => {
    if (!allowed) router.replace(role === "vendedor" ? "/vendedor" : "/contabil");
  }, [allowed, router, role]);
  // Tela não permitida para este perfil: nem monta (evita erro antes do redirecionamento)
  return allowed ? <>{children}</> : null;
}
