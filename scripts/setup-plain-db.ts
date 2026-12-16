/**
 * Prepares a plain PostgreSQL database (no Supabase) for the database tests,
 * for example in GitHub Actions: adds a small stand-in for Supabase's login
 * system, then applies every migration and seed file in order.
 *
 *   DATABASE_URL=postgresql://... npm run db:setup-plain
 *
 * With a local Supabase (`npx supabase start`) you don't need this:
 * `npx supabase db reset` does the same job.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Set DATABASE_URL to the database to prepare.");
  process.exit(1);
}

async function main() {
  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    const { rowCount } = await db.query("select 1 from pg_namespace where nspname = 'auth'");
    if (rowCount === 0) {
      console.log("Adding the Supabase stand-in");
      await db.query(readFileSync("tests/db/supabase-shim.sql", "utf8"));
    }
    for (const dir of ["supabase/migrations", "supabase/seeds"]) {
      for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
        console.log(`Running ${dir}/${file}`);
        await db.query(readFileSync(join(dir, file), "utf8"));
      }
    }
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
