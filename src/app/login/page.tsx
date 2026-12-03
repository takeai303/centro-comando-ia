"use client";
import { useState } from "react";
import { Cpu, Lock } from "lucide-react";
import { Button, Input, Label } from "@/components/ui";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "Falha no login");
    window.location.href = "/";
  }

  return (
    <main className="grid-bg flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-panel/90 p-8 shadow-[0_0_60px_rgba(34,211,238,0.08)] backdrop-blur">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-accent/40 bg-accent/10">
            <Cpu className="h-6 w-6 text-accent" />
          </div>
          <h1 className="text-lg font-semibold tracking-wide">CENTRO DE COMANDO IA</h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-ok" /> Acesso restrito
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
          {error && <p className="text-sm text-bad">{error}</p>}
          <Button type="submit" loading={loading} className="w-full">
            <Lock className="h-4 w-4" /> Entrar
          </Button>
        </div>
      </form>
    </main>
  );
}
