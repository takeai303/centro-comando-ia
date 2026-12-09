// Página legal pública (Política de Privacidade, Termos, Exclusão de Dados) no padrão visual da Scala AI
import Link from "next/link";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f6f9fc] text-slate-800 [font-family:Inter,system-ui,sans-serif]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <Link href="/oferta">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/brand/scala-logo.png" alt="Scala AI" className="h-12 w-auto" /></Link>
          <nav className="flex gap-4 text-sm text-slate-500"><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos</Link><Link href="/exclusao-de-dados">Exclusão de dados</Link></nav>
        </div>
      </header>
      <article className="mx-auto max-w-4xl px-5 py-10 leading-relaxed [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-black [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-3 [&_ul]:mt-2">
        <h1 className="text-3xl font-black">{title}</h1>
        <p className="text-sm text-slate-500">Última atualização: {updated}</p>
        {children}
      </article>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">© 2026 Scala AI · Tecnologia em marketing e vendas</footer>
    </main>
  );
}

export const CONTATO = "drempreendimentos1@outlook.com.br";
