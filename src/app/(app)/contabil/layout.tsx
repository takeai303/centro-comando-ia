import { requireAnyModule } from "@/lib/guards";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireAnyModule(["financeiro"]);
  return <>{children}</>;
}
