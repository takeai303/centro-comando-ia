// Página pública: o cliente autoriza a conta de anúncios dele para a agência / gestor de tráfego
export const dynamic = "force-dynamic";

export default async function Conectar({ params, searchParams }: { params: Promise<{ k: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { k } = await params;
  const sp = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b1a2e] p-6 text-white [font-family:Inter,system-ui,sans-serif]">
      <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/5 p-8 text-center shadow-2xl backdrop-blur">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/scala-logo-dark.png" alt="Scala AI" className="mx-auto h-24 w-auto" />
        {sp.ok !== undefined ? (
          <>
            <h1 className="mt-6 text-2xl font-black">Pronto, tudo conectado! ✅</h1>
            <p className="mt-3 text-white/75">{Number(sp.ok) ? `${sp.ok} conta(s) de anúncio autorizada(s).` : "Autorização concluída."} A sua agência já consegue acompanhar e otimizar os seus anúncios. Pode fechar esta página.</p>
          </>
        ) : (
          <>
            <h1 className="mt-6 text-2xl font-black">Autorizar acesso aos seus anúncios</h1>
            <p className="mt-3 text-white/75">Quem te enviou este link vai acompanhar as suas campanhas da Meta (Facebook e Instagram) pela Scala AI: números, análises e recomendações.</p>
            <ul className="mx-auto mt-5 max-w-sm space-y-2 text-left text-sm text-white/80">
              <li>✓ Você entra com o seu Facebook e escolhe as contas</li>
              <li>✓ Sua senha nunca é compartilhada</li>
              <li>✓ Você pode remover o acesso quando quiser, no próprio Facebook</li>
            </ul>
            {sp.erro && <p className="mt-5 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">{sp.erro}</p>}
            <a href={`/api/public/meta-invite/start?k=${encodeURIComponent(k)}`} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1877F2] px-6 py-3 font-bold text-white shadow-lg hover:opacity-90">Continuar com o Facebook</a>
          </>
        )}
        <p className="mt-8 text-xs text-white/40">Scala AI · Tecnologia em marketing e vendas</p>
      </div>
    </main>
  );
}
