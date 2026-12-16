/**
 * Loads a developer's price list (CSV) into the database.
 *
 *   npm run import:price-list -- <file.csv> --development st-helena-views [--date 2026-12-11] [--dry-run]
 *
 * What it does:
 *   * adds stands that are new on the list
 *   * updates price, status, size, phase and address where they changed
 *   * leaves stands that aren't on the list alone (and tells you about them)
 *   * records the import in price_lists and every change in price_list_changes
 *
 * It never touches the internal "critical list" flag, plan positions or notes.
 * With --dry-run it only shows what would change.
 *
 * Needs DATABASE_URL (the database connection string from Supabase:
 * Project Settings > Database > Connection string). Keep it out of Git.
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { parsePriceListCsv } from "../src/lib/price-list/parse";
import { diffPriceList, type ExistingStand } from "../src/lib/price-list/diff";
import { formatRand } from "../src/lib/format";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    development: { type: "string" },
    date: { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});

const file = positionals[0];
if (!file || !values.development) {
  console.error("Usage: npm run import:price-list -- <file.csv> --development <slug> [--date YYYY-MM-DD] [--dry-run]");
  process.exit(1);
}
if (values.date && !/^\d{4}-\d{2}-\d{2}$/.test(values.date)) {
  console.error("--date must look like 2026-12-11");
  process.exit(1);
}

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

async function main() {
  const { rows, errors } = parsePriceListCsv(readFileSync(file, "utf8"));
  if (errors.length > 0) {
    console.error(`The price list has ${errors.length} problem(s). Nothing was imported.`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exit(1);
  }

  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();
  try {
    await db.query("begin");
    const dev = await db.query(
      "select id, organisation_id, public_name from public.developments where slug = $1",
      [values.development],
    );
    if (dev.rowCount === 0) throw new Error(`No development with slug "${values.development}".`);
    const { id: developmentId, organisation_id: organisationId, public_name: publicName } = dev.rows[0];

    const existing = await db.query(
      `select id, erf_number, phase, street_address, size_m2, price, status
       from public.stands where development_id = $1 for update`,
      [developmentId],
    );
    const stands: ExistingStand[] = existing.rows.map((s) => ({
      id: s.id,
      erfNumber: s.erf_number,
      phase: s.phase,
      streetAddress: s.street_address,
      sizeM2: s.size_m2 === null ? null : Number(s.size_m2),
      price: s.price === null ? null : Number(s.price),
      status: s.status,
    }));

    const diff = diffPriceList(stands, rows);
    console.log(`${publicName}: ${rows.length} stands on the list.`);
    console.log(`  New stands:       ${diff.added.length}`);
    console.log(`  Changed stands:   ${diff.updated.length}`);
    console.log(`  Unchanged:        ${diff.unchanged}`);
    console.log(`  Not on this list: ${diff.missingFromList.length} (left as they are)`);
    for (const change of diff.changes.filter((c) => c.changeType !== "added")) {
      const show = (v: string | null) => (change.changeType === "price" ? formatRand(v) : (v ?? "-"));
      console.log(`    Erf ${change.erfNumber}: ${change.changeType} ${show(change.oldValue)} -> ${show(change.newValue)}`);
    }
    for (const stand of diff.missingFromList) console.log(`    Erf ${stand.erfNumber} is not on this list`);

    if (values["dry-run"]) {
      await db.query("rollback");
      console.log("Dry run: nothing was changed.");
      return;
    }

    const list = await db.query(
      `insert into public.price_lists (organisation_id, development_id, file_name, list_date, summary)
       values ($1, $2, $3, $4, $5) returning id`,
      [
        organisationId,
        developmentId,
        basename(file),
        values.date ?? null,
        {
          stands_on_list: rows.length,
          added: diff.added.length,
          changed: diff.updated.length,
          unchanged: diff.unchanged,
          not_on_list: diff.missingFromList.map((s) => s.erfNumber),
        },
      ],
    );
    const priceListId = list.rows[0].id;

    const standIds = new Map<string, string>();
    for (const row of diff.added) {
      const inserted = await db.query(
        `insert into public.stands
           (organisation_id, development_id, erf_number, phase, developer_ref, street_address, size_m2, price, status)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
        [organisationId, developmentId, row.erfNumber, row.phase, row.developerRef, row.streetAddress,
         row.sizeM2, row.price, row.status ?? "available"],
      );
      standIds.set(row.erfNumber, inserted.rows[0].id);
    }
    for (const { stand, row } of diff.updated) {
      await db.query(
        `update public.stands set
           price = coalesce($2, price),
           status = coalesce($3, status),
           size_m2 = coalesce($4, size_m2),
           phase = coalesce($5, phase),
           street_address = coalesce($6, street_address),
           developer_ref = coalesce($7, developer_ref)
         where id = $1`,
        [stand.id, row.price, row.status, row.sizeM2, row.phase, row.streetAddress, row.developerRef],
      );
    }
    for (const change of diff.changes) {
      await db.query(
        `insert into public.price_list_changes
           (organisation_id, development_id, price_list_id, stand_id, erf_number, change_type, old_value, new_value)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [organisationId, developmentId, priceListId, change.standId ?? standIds.get(change.erfNumber) ?? null,
         change.erfNumber, change.changeType, change.oldValue, change.newValue],
      );
    }
    await db.query("commit");
    console.log("Imported.");
  } catch (error) {
    await db.query("rollback").catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
