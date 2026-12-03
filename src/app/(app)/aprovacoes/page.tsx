"use client";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { ApprovalQueue } from "@/components/ApprovalQueue";
import { Badge, Card, Empty, Loading, useApi } from "@/components/ui";
import { dateTimeBR } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Page() {
  const [tab, setTab] = useState<"pending" | "history">("pending");
  const hist = useApi<any[]>(tab === "history" ? "/api/approvals?status=ALL" : null);
  return (
    <>
      <PageHeader title="Para Aprovar" subtitle="Toda ação criada pela IA (campanhas, e-mails, cobranças e respostas do Instagram) só é executada após o seu clique." />
      <div className="mb-4 flex gap-2">
        {(["pending", "history"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-lg border px-3 py-1.5 text-sm ${tab === t ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-muted"}`}>
            {t === "pending" ? "Pendentes" : "Histórico"}
          </button>
        ))}
      </div>
      {tab === "pending" ? (
        <div className="max-w-3xl"><ApprovalQueue /></div>
      ) : (
        <Card>
          {hist.loading ? <Loading /> : !hist.data?.length ? <Empty>Sem histórico.</Empty> : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Data</th><th>Tipo</th><th>Título</th><th>Status</th></tr></thead>
              <tbody>
                {hist.data.map((a) => (
                  <tr key={a.id} className="border-t border-line">
                    <td className="py-2 font-mono text-xs text-muted">{dateTimeBR(a.createdAt)}</td>
                    <td><Badge>{a.type}</Badge></td>
                    <td className="max-w-md truncate">{a.title}</td>
                    <td><Badge tone={a.status === "APPROVED" ? "ok" : a.status === "REJECTED" ? "neutral" : a.status === "FAILED" ? "bad" : "warn"}>{a.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </>
  );
}
