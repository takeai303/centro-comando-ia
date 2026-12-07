// Cópia única dos dados do banco antigo (Netlify Database) para o banco novo (ex.: Postgres do Railway).
// Roda na inicialização só quando SOURCE_DATABASE_URL está definida. Não apaga nada: insere as linhas que faltam
// (ON CONFLICT DO NOTHING) e marca a cópia como feita. Depois de conferir, remova SOURCE_DATABASE_URL.
import pg from "pg";

const src = process.env.SOURCE_DATABASE_URL;
const dst = process.env.DATABASE_URL;
if (!src || !dst) process.exit(0);
const ssl = (u) => (/localhost|127\.0\.0\.1|\.railway\.internal/.test(u) ? false : { rejectUnauthorized: false });
const a = new pg.Client({ connectionString: src, ssl: ssl(src) });
const b = new pg.Client({ connectionString: dst, ssl: ssl(dst) });
const q = (id) => `"${id.replace(/"/g, '""')}"`;
try {
  await a.connect(); await b.connect();
  await b.query(`CREATE TABLE IF NOT EXISTS "_copia_netlify" (feito_em timestamptz NOT NULL DEFAULT now(), linhas bigint)`);
  if ((await b.query(`SELECT 1 FROM "_copia_netlify" LIMIT 1`)).rowCount) { console.log("[copy-db] cópia já feita antes; nada a fazer."); process.exit(0); }
  for (const c of [a, b]) await c.query(`SELECT set_config('app.bypass_rls','on',false)`);
  await b.query(`SET session_replication_role = replica`); // sem checar chaves estrangeiras durante a cópia
  const tables = (await a.query(`SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name NOT LIKE '\\_%' ORDER BY table_name`)).rows.map((r) => r.table_name);
  const dstTables = new Set((await b.query(`SELECT table_name FROM information_schema.tables WHERE table_schema='public'`)).rows.map((r) => r.table_name));
  let total = 0;
  for (const t of tables) {
    if (!dstTables.has(t)) { console.log(`[copy-db] ${t}: não existe no banco novo, pulando`); continue; }
    const cols = (await b.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t])).rows;
    const srcCols = new Set((await a.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t])).rows.map((r) => r.column_name));
    const use = cols.filter((c) => srcCols.has(c.column_name));
    const json = new Set(use.filter((c) => c.data_type === "json" || c.data_type === "jsonb").map((c) => c.column_name));
    const list = use.map((c) => q(c.column_name)).join(",");
    let off = 0, n = 0;
    for (;;) {
      const rows = (await a.query(`SELECT ${list} FROM ${q(t)} ORDER BY 1 LIMIT 500 OFFSET ${off}`)).rows;
      if (!rows.length) break;
      const vals = []; const ph = [];
      rows.forEach((r, i) => {
        ph.push(`(${use.map((c, j) => `$${i * use.length + j + 1}`).join(",")})`);
        for (const c of use) { const v = r[c.column_name]; vals.push(json.has(c.column_name) && v !== null ? JSON.stringify(v) : v); }
      });
      const res = await b.query(`INSERT INTO ${q(t)} (${list}) VALUES ${ph.join(",")} ON CONFLICT DO NOTHING`, vals);
      n += res.rowCount; off += rows.length;
    }
    total += n;
    console.log(`[copy-db] ${t}: ${n} linhas copiadas`);
  }
  // acerta contadores automáticos (se houver)
  const seqs = (await b.query(`SELECT s.relname seq, t.relname tbl, a.attname col FROM pg_class s JOIN pg_depend d ON d.objid=s.oid JOIN pg_class t ON t.oid=d.refobjid JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=d.refobjsubid WHERE s.relkind='S'`)).rows;
  for (const s of seqs) await b.query(`SELECT setval('${s.seq}', GREATEST((SELECT COALESCE(MAX(${q(s.col)}),0) FROM ${q(s.tbl)}),1))`).catch(() => {});
  await b.query(`INSERT INTO "_copia_netlify" (linhas) VALUES ($1)`, [total]);
  console.log(`[copy-db] concluído: ${total} linhas`);
} catch (e) {
  // Não impede o painel de subir: a cópia é tentada de novo na próxima inicialização
  console.error("[copy-db] falhou (o painel sobe mesmo assim; a cópia será tentada de novo no próximo deploy):", e.message);
  process.exitCode = 0;
} finally {
  await a.end().catch(() => {}); await b.end().catch(() => {});
}
