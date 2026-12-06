"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Rocket, Check } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { Button, Input, Label } from "@/components/ui";

const PERKS = ["Atendimento com IA no WhatsApp e Instagram", "CRM Kanban, agenda e e-mails", "Financeiro, equipe e vendedores", "Prospecção, SMS e disparos", "Agentes de IA e Escritório Virtual"];

function Form() {
  const sp = useSearchParams();
  const plano = sp.get("plano") === "anual" ? "anual" : "mensal";
  const [f, setF] = useState({ name: "", company: "", email: "", phone: "", document: "", password: "", website: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/public/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, plano, k: sp.get("k") ?? "" }) });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "Não foi possível concluir o cadastro.");
    window.location.href = "/";
  }

  return (
    <main data-palette="scala" className="app-shell grid-bg relative flex min-h-screen items-center justify-center p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-line bg-panel/95 shadow-[0_20px_70px_rgba(21,101,192,0.18)] md:grid-cols-[1fr_1.15fr]">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-[#0b2a4a] via-[#0f4c75] to-[#12a37a] p-8 text-white md:flex">
          <div>
            <ScalaLogo className="mb-6 h-24" />
            <h2 className="text-2xl font-black leading-tight">Seu painel completo com IA pronto em 1 minuto</h2>
            <p className="mt-2 text-sm text-white/80">Crie sua conta e comece a usar agora mesmo.</p>
          </div>
          <ul className="mt-6 space-y-2 text-sm">
            {PERKS.map((p) => <li key={p} className="flex items-center gap-2"><Check className="h-4 w-4 text-[#7dffb8]" /> {p}</li>)}
          </ul>
        </div>
        <form onSubmit={submit} className="space-y-3 p-6 sm:p-8">
          <div className="mb-2 text-center md:text-left">
            <ScalaLogo className="mx-auto mb-3 h-20 md:hidden" />
            <h1 className="text-xl font-black">Criar minha conta</h1>
            <p className="text-xs text-muted">Plano {plano === "anual" ? "anual (12 meses)" : "mensal (30 dias)"} · acesso imediato</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label>Seu nome</Label><Input value={f.name} onChange={set("name")} required autoComplete="name" /></div>
            <div><Label>Nome da empresa</Label><Input value={f.company} onChange={set("company")} required autoComplete="organization" /></div>
            <div><Label>WhatsApp (com DDD)</Label><Input value={f.phone} onChange={set("phone")} required inputMode="tel" placeholder="(11) 99999-9999" autoComplete="tel" /></div>
            <div><Label hint="(opcional)">CPF ou CNPJ</Label><Input value={f.document} onChange={set("document")} inputMode="numeric" /></div>
          </div>
          <div><Label>E-mail (será seu login)</Label><Input type="email" value={f.email} onChange={set("email")} required autoComplete="email" /></div>
          <div><Label>Crie uma senha</Label><Input type="password" value={f.password} onChange={set("password")} required minLength={6} placeholder="mín. 6 caracteres" autoComplete="new-password" /></div>
          <input value={f.website} onChange={set("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          {error && <p className="text-sm text-bad">{error}</p>}
          <Button type="submit" loading={loading} className="w-full py-3"><Rocket className="h-4 w-4" /> Criar conta e acessar o painel</Button>
          <p className="text-center text-xs text-muted">Já tem conta? <Link href="/login" className="text-accent hover:underline">Entrar</Link></p>
        </form>
      </div>
    </main>
  );
}

export default function CadastroPage() {
  return <Suspense><Form /></Suspense>;
}
