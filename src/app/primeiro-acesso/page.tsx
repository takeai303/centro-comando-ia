"use client";
import { useState } from "react";
import { KeyRound } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { Button, Input, Label } from "@/components/ui";

// Quem comprou a Scala AI (Hotmart, PerfectPay ou outro checkout) cria aqui as credenciais.
// O plano comprado é reconhecido pelo e-mail da compra e travado no CPF/CNPJ do comprador.
export default function PrimeiroAcesso() {
  const [f, setF] = useState({ name: "", company: "", email: "", document: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError("");
    const res = await fetch("/api/public/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, primeiroAcesso: true }) });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "Não foi possível criar o acesso.");
    window.location.href = "/";
  }
  return (
    <main data-palette="scala" className="app-shell grid-bg relative flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-line bg-panel/90 p-8 shadow-[0_20px_70px_rgba(21,101,192,0.18)] backdrop-blur">
        <div className="mb-6 flex flex-col items-center text-center">
          <ScalaLogo className="mb-3 h-28" />
          <h1 className="text-lg font-bold">Crie suas credenciais de acesso</h1>
          <p className="mt-1 text-xs text-muted">Use o mesmo e-mail e o mesmo CPF/CNPJ da compra. O seu plano é liberado na hora.</p>
        </div>
        <div className="space-y-3">
          <div><Label>Seu nome</Label><Input value={f.name} onChange={set("name")} required /></div>
          <div><Label>Nome da empresa</Label><Input value={f.company} onChange={set("company")} required /></div>
          <div><Label>E-mail da compra</Label><Input type="email" autoComplete="username" value={f.email} onChange={set("email")} required /></div>
          <div><Label>CPF ou CNPJ da compra</Label><Input value={f.document} onChange={set("document")} inputMode="numeric" placeholder="000.000.000-00" required /></div>
          <div><Label>WhatsApp com DDD</Label><Input value={f.phone} onChange={set("phone")} placeholder="71 99999-9999" required /></div>
          <div><Label>Crie uma senha</Label><Input type="password" autoComplete="new-password" value={f.password} onChange={set("password")} minLength={6} required /></div>
          {error && <p className="text-sm text-bad">{error}</p>}
          <Button type="submit" loading={loading} className="w-full"><KeyRound className="h-4 w-4" /> Criar acesso e entrar</Button>
          <p className="text-center text-xs text-muted">Já tem acesso? <a href="/login" className="text-accent hover:underline">Entrar</a></p>
        </div>
      </form>
    </main>
  );
}
