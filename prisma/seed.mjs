// Cria o administrador padrão (admin@sistema.com / senha123) se ainda não existir.
// O sistema também faz isso sozinho no primeiro acesso à tela de login.
import pg from "pg";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL;
const client = new pg.Client({ connectionString: url, ssl: url?.includes("localhost") ? false : { rejectUnauthorized: false } });
await client.connect();
const { rows } = await client.query(`SELECT COUNT(*)::int AS n FROM "User"`);
if (rows[0].n === 0) {
  const hash = await bcrypt.hash("senha123", 10);
  await client.query(`INSERT INTO "User" ("id","email","name","passwordHash","updatedAt") VALUES ($1,$2,$3,$4,NOW())`, [crypto.randomUUID(), "admin@sistema.com", "Administrador", hash]);
  console.log("Admin criado: admin@sistema.com / senha123");
} else console.log("Usuários já existem, nada a fazer.");
await client.end();
