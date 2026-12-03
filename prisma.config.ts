import "dotenv/config";
import { defineConfig } from "prisma/config";

// Usa DATABASE_URL (Neon/Supabase) ou NETLIFY_DB_URL (Netlify Database)
const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || "postgresql://user:pass@localhost:5432/db";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url },
});
