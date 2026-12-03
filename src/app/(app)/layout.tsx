import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Sidebar, MobileNav } from "@/components/Sidebar";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  return (
    <div className="flex min-h-screen">
      <Sidebar name={session.name} email={session.email} />
      <div className="min-w-0 flex-1">
        <MobileNav />
        <main className="mx-auto max-w-[1500px] p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
