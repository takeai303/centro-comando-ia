import { requireModule } from "@/lib/guards";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireModule(["prospeccao", "disparo"]); // plano médio: só os disparos (a prospecção fica travada na página)
  return <>{children}</>;
}
