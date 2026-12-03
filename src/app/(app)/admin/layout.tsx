import { requireSuperAdmin } from "@/lib/guards";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();
  return <>{children}</>;
}
