"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { KeyRound, Mail } from "lucide-react";
import { ScalaLogo } from "@/components/Brand";
import { Button, Input, Label } from "@/components/ui";

// "Esqueci minha senha": sem ?t= pede o e-mail; com ?t= (link recebido) cria a nova senha
function Inner() {
  const sp = useSearchParams();
  const t = sp.get("t") ?? "";
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [valid, setValid] = useState<boolean | null>(t ? null : true);
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!t) return;
    fetch(`/api/public/password-reset?t=${encodeURIComponent(t)}`).then((r) => r.json()).then((d) => { setValid(Boolean(d.ok)); if (d.email) setEmail(d.email); }).catch(() => setValid(false));
  }, [t]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (t && pass !== pass2) return setError("As duas senhas não são iguais.");
    setLoading(true);
    const res = await fetch("/api/public/password-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(t ? { t, password: pass } : { email }) });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "Não foi possível continuar.");
    if (t) setDone(true); else setSent(true);
  }

  return (
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-line bg-panel/90 p-8 shadow-[0_20px_70px_rgba(21,101,192,0.18)] backdrop-blur">
      <div className="mb-6 flex flex-col items-center text-center">
        <ScalaLogo className="mb-3 h-24" />
        <h1 className="text-lg font-bold">{t ? "Crie sua nova senha" : "Esqueci minha senha"}</h1>
        <p className="mt-1 text-xs text-muted">{t ? email : "Digite exatamente o e-mail usado na compra. Enviamos um link no seu e-mail e no seu WhatsApp para criar uma nova senha."}</p>
      </div>
      <div className="space-y-3">
        {done ? (
          <>
            <p className="rounded-xl border border-ok/50 bg-ok/10 p-3 text-center text-sm font-semibold text-ok">Senha alterada! Já pode entrar com a nova senha.</p>
            <a href="/login" className="block rounded-xl bg-accent px-4 py-2.5 text-center text-sm font-bold text-on-accent">Entrar no painel</a>
          </>
        ) : sent ? (
          <p className="rounded-xl border border-ok/50 bg-ok/10 p-3 text-center text-sm">Pronto! O link chegou no seu e-mail e no WhatsApp cadastrados (vale por 1 hora). Confira também a caixa de spam.</p>
        ) : t && valid === null ? (
          <p className="text-center text-sm text-muted">Conferindo o link…</p>
        ) : t && !valid ? (
          <>
            <p className="text-center text-sm text-bad">Este link expirou ou já foi usado.</p>
            <a href="/redefinir-senha" className="block text-center text-sm text-accent hover:underline">Pedir um novo link</a>
          </>
        ) : t ? (
          <>
            <div><Label>Nova senha</Label><Input type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} minLength={6} required /></div>
            <div><Label>Repita a nova senha</Label><Input type="password" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} minLength={6} required /></div>
            {error && <p className="text-sm text-bad">{error}</p>}
            <Button type="submit" loading={loading} className="w-full"><KeyRound className="h-4 w-4" /> Salvar nova senha</Button>
          </>
        ) : (
          <>
            <div><Label>E-mail usado na compra</Label><Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            {error && <p className="text-sm text-bad">{error}</p>}
            <Button type="submit" loading={loading} className="w-full"><Mail className="h-4 w-4" /> Enviar link</Button>
          </>
        )}
        <p className="text-center text-xs text-muted"><a href="/login" className="text-accent hover:underline">Voltar para o login</a></p>
      </div>
    </form>
  );
}

export default function RedefinirSenha() {
  return (
    <main data-palette="scala" className="app-shell grid-bg relative flex min-h-screen items-center justify-center p-4">
      <Suspense><Inner /></Suspense>
    </main>
  );
}
