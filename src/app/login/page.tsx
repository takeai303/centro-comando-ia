"use client";
import { useState } from "react";
import { Lock } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Input, Label } from "@/components/ui";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [payUrl, setPayUrl] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    setPayUrl(data.payUrl || "");
    if (!res.ok) return setError(data.error || "Falha no login");
    window.location.href = "/";
  }

  return (
    <main data-palette="scala" className="app-shell grid-bg relative flex min-h-screen items-center justify-center p-4">
      <ThemeToggle className="absolute right-4 top-4" />
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-panel/90 p-8 shadow-[0_20px_70px_rgba(21,101,192,0.18)] backdrop-blur">
        <div className="mb-8 flex flex-col items-center text-center">
          <ScalaLogo className="mb-4 h-36" />
          <h1 className="text-sm font-semibold tracking-[0.2em] text-muted">CENTRO DE COMANDO IA</h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-accent" /> Acesso restrito
          </p>
        </div>
        <div className="space-y-4">
          <div>
            <Label>E-mail</Label>
            <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@sistema.com" required />
          </div>
          <div>
            <Label>Senha</Label>
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
          </div>
          <div className="-mt-1 text-right"><a href="/redefinir-senha" className="text-xs text-accent hover:underline">Esqueci minha senha</a></div>
          {error && <p className="text-sm text-bad">{error}</p>}
          {payUrl && <a href={payUrl} target="_blank" rel="noreferrer" className="block rounded-xl bg-ok px-4 py-2.5 text-center text-sm font-bold text-white">Pagar e liberar meu painel</a>}
          <Button type="submit" loading={loading} className="w-full">
            <Lock className="h-4 w-4" /> Entrar
          </Button>
          <a href="/primeiro-acesso" className="block rounded-xl border border-ok/50 bg-ok/10 px-4 py-2.5 text-center text-sm font-semibold text-ok hover:bg-ok/20">Acabou de comprar? Crie suas credenciais de acesso</a>
          <p className="text-center text-xs text-muted">Ainda não é cliente? <a href="/cadastro" className="text-accent hover:underline">Ver os planos</a></p>
        </div>
      </form>
    </main>
  );
}
