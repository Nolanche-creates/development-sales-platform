/**
 * Loads stand boundaries (the site plan) for a development.
 *
 *   npm run import:site-plan -- data/site-plans/st-helena-views.json [--dry-run]
 *
 * The file lists each erf's corners as [latitude, longitude]. They are turned
 * into a flat drawing in metres and saved on the matching stands. Only the
 * plan position changes: prices, statuses, flags and notes are left alone.
 * Erfs in the file that aren't in the database are listed and skipped.
 *
 * Needs DATABASE_URL, like the price list import.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { toPlanShapes, type LatLng } from "../src/lib/site/plan-shapes";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { "dry-run": { type: "boolean", default: false } },
});

const file = positionals[0];
if (!file) {
  console.error("Usage: npm run import:site-plan -- <file.json> [--dry-run]");
  process.exit(1);
}

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

async function main() {
  const plan = JSON.parse(readFileSync(file, "utf8")) as { development: string; stands: Record<string, LatLng[]> };
  const shapes = toPlanShapes(plan.stands);

  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();
  try {
    await db.query("begin");
    const dev = await db.query("select id, public_name from public.developments where slug = $1", [plan.development]);
    if (dev.rowCount !== 1) throw new Error(`No development with the slug "${plan.development}".`);

    const updated: string[] = [];
    const missing: string[] = [];
    for (const [erf, shape] of Object.entries(shapes)) {
      const res = await db.query(
        "update public.stands set plan_shape = $1 where development_id = $2 and erf_number = $3",
        [JSON.stringify(shape), dev.rows[0].id, erf],
      );
      (res.rowCount ? updated : missing).push(erf);
    }
    const without = await db.query(
      "select count(*)::int as n from public.stands where development_id = $1 and plan_shape is null",
      [dev.rows[0].id],
    );

    console.log(`${dev.rows[0].public_name}: ${updated.length} stands placed on the plan.`);
    if (missing.length) console.log(`Not in the database, skipped: ${missing.join(", ")}`);
    console.log(`Stands still without a plan position: ${without.rows[0].n}`);

    if (values["dry-run"]) {
      await db.query("rollback");
      console.log("Dry run: nothing was saved.");
    } else {
      await db.query("commit");
    }
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
