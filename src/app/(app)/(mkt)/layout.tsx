import { Suspense } from "react";
import { HubShell } from "@/components/HubShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Suspense><HubShell hub="escritorio">{children}</HubShell></Suspense>;
}
