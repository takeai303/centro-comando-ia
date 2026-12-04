"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

// Perfil Contador: só acessa o relatório contábil e as telas financeiras (somente leitura)
const ALLOWED = ["/contabil", "/infinitepay", "/financeiro"];
export function ContadorGuard() {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!ALLOWED.some((p) => path === p || path.startsWith(p + "/"))) router.replace("/contabil");
  }, [path, router]);
  return null;
}
