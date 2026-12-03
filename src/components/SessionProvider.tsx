"use client";
import { createContext, useContext } from "react";
import type { AppContext } from "@/lib/auth";

const Ctx = createContext<AppContext | null>(null);

export function SessionProvider({ value, children }: { value: AppContext; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSession fora do SessionProvider");
  return v;
}

export function useHasModule() {
  const s = useSession();
  return (m: string) => s.modules.includes(m as AppContext["modules"][number]);
}
