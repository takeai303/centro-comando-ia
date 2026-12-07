// Executado no build. Se DATABASE_URL (Neon/Supabase) estiver definida, aplica o schema SQL
// (idempotente). Com Netlify Database, a própria Netlify aplica netlify/database/migrations.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("[db-setup] DATABASE_URL ausente: usando Netlify Database (migrações aplicadas pela Netlify).");
  process.exit(0);
}
const dir = path.join(process.cwd(), "netlify/database/migrations");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const client = new pg.Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1|\.railway\.internal|sslmode=disable/.test(url) ? false : { rejectUnauthorized: false } });
try {
  await client.connect();
  for (const f of files) {
    await client.query(fs.readFileSync(path.join(dir, f), "utf8"));
    console.log(`[db-setup] aplicado: ${f}`);
  }
} catch (e) {
  console.error("[db-setup] falhou:", e.message);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
