"use client";
// Relatório de Tráfego em PDF: versão para impressão do último relatório do Analista de Tráfego IA.
// O botão "Salvar em PDF" abre a impressão do navegador (Destino: Salvar como PDF).
import { useEffect, useState } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
const brl = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const n = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR"));
const VERD: Record<string, string> = { escalar: "Escalar", manter: "Manter", otimizar: "Otimizar", pausar: "Pausar", reativar: "Reativar", "sem dados": "Sem dados" };
const VCOL: Record<string, string> = { escalar: "#16a34a", manter: "#2563eb", otimizar: "#d97706", pausar: "#dc2626", reativar: "#7c3aed", "sem dados": "#64748b" };

export default function RelatorioTrafego() {
  const [r, setR] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch("/api/meta-ads/analyze").then((x) => x.json()).then((j) => (j.report ? setR(j.report) : setErr(j.error || "Nenhum relatório gerado ainda. Gere a análise em Tráfego Pago."))).catch(() => setErr("Não foi possível carregar o relatório."));
  }, []);
  useEffect(() => { if (r) setTimeout(() => window.print(), 900); }, [r]);

  if (err) return <p style={{ padding: 40, fontFamily: "sans-serif" }}>{err}</p>;
  if (!r) return <p style={{ padding: 40, fontFamily: "sans-serif" }}>Carregando relatório…</p>;
  const a = r.analysis, d = r.data, t = d.totais;
  const top = [...d.anuncios].filter((x: any) => x.gasto > 0).sort((x: any, y: any) => (x.cpa ?? 1e9) - (y.cpa ?? 1e9)).slice(0, 10);

  return (
    <div className="rel">
      <style>{`
        body{background:#fff!important;color:#0f172a!important}
        .rel{max-width:900px;margin:0 auto;padding:32px;font-family:Inter,Arial,sans-serif;font-size:12px;color:#0f172a;background:#fff}
        .rel h1{font-size:24px;margin:0}.rel h2{font-size:15px;margin:22px 0 8px;border-bottom:2px solid #0ea5e9;padding-bottom:4px}
        .rel table{width:100%;border-collapse:collapse;margin-top:6px}.rel th,.rel td{border-bottom:1px solid #e2e8f0;padding:5px 6px;text-align:right;vertical-align:top}
        .rel th{background:#f1f5f9;font-size:10px;text-transform:uppercase}.rel td:first-child,.rel th:first-child{text-align:left}
        .kp{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.kp div{border:1px solid #e2e8f0;border-radius:10px;padding:8px}.kp b{display:block;font-size:16px}
        .tag{display:inline-block;color:#fff;border-radius:999px;padding:1px 8px;font-weight:700;font-size:10px}
        .box{border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-top:6px}.no-print{margin-bottom:16px}
        .rel ul{list-style:disc;margin:4px 0;padding-left:18px}.rel ol{list-style:decimal;margin:4px 0;padding-left:18px}.rel li{margin:2px 0}
        @media print{.no-print{display:none}.rel{padding:0}h2{break-after:avoid}tr{break-inside:avoid}}
        @page{size:A4;margin:14mm}
      `}</style>
      <div className="no-print"><button onClick={() => window.print()} style={{ background: "#0ea5e9", color: "#fff", border: 0, borderRadius: 8, padding: "8px 14px", fontWeight: 700, cursor: "pointer" }}>Salvar em PDF</button> <span style={{ color: "#64748b" }}>Na janela de impressão, escolha “Salvar como PDF”.</span></div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
        <div>
          <p style={{ margin: 0, color: "#0ea5e9", fontWeight: 800, letterSpacing: ".1em", fontSize: 10 }}>SCALA AI · RELATÓRIO DE TRÁFEGO PAGO</p>
          <h1>{d.conta || "Conta de anúncios"}</h1>
          <p style={{ margin: "4px 0 0", color: "#64748b" }}>Período: {d.periodo === "max" ? "máximo (desde o início)" : d.periodo} · gerado em {new Date(r.at).toLocaleString("pt-BR")}</p>
        </div>
        <div style={{ textAlign: "center", border: "2px solid #0ea5e9", borderRadius: 12, padding: "6px 14px" }}><b style={{ fontSize: 26 }}>{a.nota}</b><div style={{ fontSize: 10 }}>/10 saúde</div></div>
      </div>

      <h2>Resumo</h2>
      <p>{a.resumo}</p>
      {a.resposta && <div className="box" style={{ whiteSpace: "pre-line" }}>{a.resposta}</div>}

      <h2>Números gerais</h2>
      <div className="kp">
        <div>Investido<b>{brl(t.spend)}</b></div>
        <div>Vendas<b>{n(t.purchases)}</b>{t.cpa ? `${brl(t.cpa)} por venda` : ""}</div>
        <div>Leads<b>{n(t.leads)}</b>{t.cpl ? `${brl(t.cpl)} por lead` : ""}</div>
        <div>Conversas<b>{n(t.messages)}</b></div>
        <div>ROAS<b>{t.roas ? `${t.roas.toFixed(2)}x` : "—"}</b>{t.revenue ? `faturou ${brl(t.revenue)}` : ""}</div>
        <div>Cliques no link<b>{n(t.clicks)}</b>CTR {t.ctr?.toFixed(2)}%</div>
        <div>CPC<b>{t.clicks ? brl(t.spend / t.clicks) : "—"}</b></div>
        <div>Impressões<b>{n(t.impressions)}</b>alcance {n(t.reach)}</div>
      </div>

      {!!d.mes_a_mes?.length && (<>
        <h2>Evolução mês a mês</h2>
        <table><thead><tr><th>Mês</th><th>Gasto</th><th>Resultados</th><th>CPA</th><th>CPC</th><th>CTR</th><th>CPM</th><th>ROAS</th></tr></thead>
          <tbody>{d.mes_a_mes.map((m: any) => <tr key={m.mes}><td>{m.mes}</td><td>{brl(m.gasto)}</td><td>{n(m.compras || m.leads || m.conversas)}</td><td>{brl(m.cpa)}</td><td>{brl(m.cpc)}</td><td>{m.ctr}%</td><td>{brl(m.cpm)}</td><td>{m.roas ? `${m.roas}x` : "—"}</td></tr>)}</tbody></table>
      </>)}

      <h2>Campanhas e recomendações</h2>
      <table><thead><tr><th>Campanha</th><th>Status</th><th>Gasto</th><th>Result.</th><th>CPA</th><th>CPC</th><th>CTR</th><th>CPM</th><th>Freq.</th><th>ROAS</th><th>Veredito</th></tr></thead>
        <tbody>{d.campanhas.map((c: any) => {
          const v = a.campanhas.find((x: any) => x.id === c.id || x.nome === c.nome);
          return <tr key={c.id}><td>{c.nome}</td><td>{c.status === "ACTIVE" ? "Ativa" : "Pausada"}</td><td>{brl(c.gasto)}</td><td>{n(c.compras || c.leads || c.conversas)}</td><td>{brl(c.cpa)}</td><td>{brl(c.cpc)}</td><td>{c.ctr}%</td><td>{brl(c.cpm)}</td><td>{c.frequencia}</td><td>{c.roas ? `${c.roas}x` : "—"}</td><td>{v && <span className="tag" style={{ background: VCOL[v.veredito] ?? "#64748b" }}>{VERD[v.veredito] ?? v.veredito}</span>}</td></tr>;
        })}</tbody></table>
      {a.campanhas.map((c: any, i: number) => (
        <div key={i} className="box"><b>{c.nome}</b> · <span style={{ color: VCOL[c.veredito] }}>{VERD[c.veredito] ?? c.veredito}</span><p style={{ margin: "4px 0" }}>{c.motivo}</p>{!!c.acoes?.length && <ul>{c.acoes.map((x: string, j: number) => <li key={j}>{x}</li>)}</ul>}</div>
      ))}

      {!!top.length && (<>
        <h2>Anúncios (do menor para o maior custo por resultado)</h2>
        <table><thead><tr><th>Anúncio</th><th>Campanha</th><th>Gasto</th><th>Result.</th><th>CPA</th><th>CTR</th><th>CPC</th></tr></thead>
          <tbody>{top.map((x: any) => <tr key={x.id}><td>{x.nome}</td><td>{x.campanha}</td><td>{brl(x.gasto)}</td><td>{n(x.compras || x.leads || x.conversas)}</td><td>{brl(x.cpa)}</td><td>{x.ctr}%</td><td>{brl(x.cpc)}</td></tr>)}</tbody></table>
      </>)}

      {[["Destaques", a.destaques], ["Alertas", a.alertas], ["Próximos passos", a.proximos_passos], ["Ideias de criativos novos", a.ideias_criativos]].map(([title, items]: any) => !!items?.length && (
        <div key={title}><h2>{title}</h2>{title === "Próximos passos" ? <ol>{items.map((x: string, i: number) => <li key={i}>{x}</li>)}</ol> : <ul>{items.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>}</div>
      ))}
      <p style={{ marginTop: 24, color: "#94a3b8", fontSize: 10 }}>Dados lidos da Meta Ads (Facebook e Instagram). Recomendações geradas por IA: revise antes de aplicar.</p>
    </div>
  );
}
