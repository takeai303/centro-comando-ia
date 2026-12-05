"use client";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ui";
import { WaConnections } from "@/components/WaConnections";

export default function Page() {
  const { toast, node } = useToast();
  return (
    <>
      {node}
      <PageHeader title="Conexão WhatsApp" subtitle="Conecte o WhatsApp da empresa em 1 clique. A IA passa a responder os clientes e a alimentar o CRM automaticamente." />
      <WaConnections toast={toast} className="" />
    </>
  );
}
