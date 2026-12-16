/**
 * Proves that row-level security keeps organisations apart.
 *
 * The test builds two made-up organisations ("Alpha" and "Bravo") with a full
 * set of data each, then signs in as different people and checks what they can
 * and can't see or change. Everything happens inside one transaction that is
 * rolled back at the end, so it leaves no trace in the database.
 *
 * Run it with:  npm run test:db
 * (DATABASE_URL must point at a database with the migrations applied.)
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

// Fixed ids so the test reads clearly.
const id = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;

const USERS = {
  admin: id("a0000000", 1),
  ownerA: id("a0000000", 2),
  memberA: id("a0000000", 3), // team member in Alpha, assigned to devA1 only
  ownerB: id("a0000000", 4),
  outsider: id("a0000000", 5), // signed in, but belongs to no organisation
};
const ORG_A = id("b0000000", 1);
const ORG_B = id("b0000000", 2);
const DEV_A1 = id("c0000000", 1);
const DEV_A2 = id("c0000000", 2);
const DEV_B = id("c0000000", 3);
const BUYER_A1 = id("d0000000", 1); // in devA1
const BUYER_A2 = id("d0000000", 2); // in devA2, not assigned to memberA
const BUYER_B = id("d0000000", 3);
const STAND_A1 = id("e0000000", 1);
const STAND_A2 = id("e0000000", 2);
const STAND_B = id("e0000000", 3);

/** Every table that holds an organisation's business data. */
const ORG_TABLES = [
  "developments",
  "development_assignments",
  "house_options",
  "stands",
  "price_lists",
  "price_list_changes",
  "buyers",
  "buyer_interests",
  "activities",
  "tasks",
  "reservations",
  "bond_referrals",
  "consent_records",
  "audit_log",
];

const db = new Client({ connectionString: DATABASE_URL });

/** Run the queries in `fn` as the given user (or as an anonymous visitor). */
async function as<T>(who: keyof typeof USERS | "anon", fn: () => Promise<T>): Promise<T> {
  await db.query("savepoint as_user");
  try {
    if (who === "anon") {
      await db.query("set local role anon");
      await db.query("select set_config('request.jwt.claims', '', true)");
    } else {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: USERS[who], role: "authenticated" }),
      ]);
    }
    const result = await fn();
    await db.query("release savepoint as_user");
    await db.query("reset role");
    return result;
  } catch (error) {
    await db.query("rollback to savepoint as_user");
    await db.query("reset role");
    throw error;
  }
}

/** Expect a statement to be refused by the database. */
async function expectRefused(who: keyof typeof USERS | "anon", sql: string, params: unknown[] = []) {
  await assert.rejects(
    as(who, () => db.query(sql, params)),
    (error: Error) =>
      /row-level security|permission denied|violates foreign key/.test(error.message),
    `expected the database to refuse: ${sql}`,
  );
}

async function count(sql: string, params: unknown[] = []): Promise<number> {
  const { rows } = await db.query(sql, params);
  return Number(rows[0].count);
}

before(async () => {
  await db.connect();
  await db.query("begin");

  // --- Build two organisations with a full set of data each (as the database owner) ---
  await db.query(
    `insert into auth.users (id, email) values
       ($1, 'admin@test.example.com'), ($2, 'owner-a@test.example.com'),
       ($3, 'member-a@test.example.com'), ($4, 'owner-b@test.example.com'),
       ($5, 'outsider@test.example.com')`,
    [USERS.admin, USERS.ownerA, USERS.memberA, USERS.ownerB, USERS.outsider],
  );
  await db.query("update public.profiles set is_platform_admin = true where id = $1", [USERS.admin]);

  await db.query(
    `insert into public.organisations (id, name, slug) values
       ($1, 'Alpha Realty', 'test-alpha'), ($2, 'Bravo Realty', 'test-bravo')`,
    [ORG_A, ORG_B],
  );
  await db.query(
    `insert into public.memberships (organisation_id, user_id, role) values
       ($1, $3, 'owner'), ($1, $4, 'team_member'), ($2, $5, 'owner')`,
    [ORG_A, ORG_B, USERS.ownerA, USERS.memberA, USERS.ownerB],
  );
  await db.query(
    `insert into public.developments (id, organisation_id, name, public_name, slug) values
       ($1, $4, 'Alpha One', 'Alpha One', 'test-alpha-one'),
       ($2, $4, 'Alpha Two', 'Alpha Two', 'test-alpha-two'),
       ($3, $5, 'Bravo One', 'Bravo One', 'test-bravo-one')`,
    [DEV_A1, DEV_A2, DEV_B, ORG_A, ORG_B],
  );
  await db.query(
    `insert into public.development_assignments (development_id, organisation_id, user_id)
     values ($1, $2, $3), ($4, $5, $6)`,
    [DEV_A1, ORG_A, USERS.memberA, DEV_B, ORG_B, USERS.ownerB],
  );

  for (const [org, dev, stand, buyer, n] of [
    [ORG_A, DEV_A1, STAND_A1, BUYER_A1, 1],
    [ORG_A, DEV_A2, STAND_A2, BUYER_A2, 2],
    [ORG_B, DEV_B, STAND_B, BUYER_B, 3],
  ] as const) {
    await db.query(
      `insert into public.house_options (organisation_id, development_id, name) values ($1, $2, 'Option A')`,
      [org, dev],
    );
    await db.query(
      `insert into public.stands (id, organisation_id, development_id, erf_number, price, internal_flag, internal_flag_reason)
       values ($1, $2, $3, $4, 500000, true, 'Secret reason')`,
      [stand, org, dev, `${n}01`],
    );
    const { rows } = await db.query(
      `insert into public.price_lists (organisation_id, development_id, file_name)
       values ($1, $2, 'list.csv') returning id`,
      [org, dev],
    );
    await db.query(
      `insert into public.price_list_changes (organisation_id, development_id, price_list_id, stand_id, erf_number, change_type, new_value)
       values ($1, $2, $3, $4, $5, 'added', '500000')`,
      [org, dev, rows[0].id, stand, `${n}01`],
    );
    await db.query(
      `insert into public.buyers (id, organisation_id, development_id, full_name, phone, email)
       values ($1, $2, $3, $4, '+27 82 000 0000', $5)`,
      [buyer, org, dev, `Test Buyer ${n}`, `buyer${n}@test.example.com`],
    );
    await db.query(
      `insert into public.buyer_interests (organisation_id, buyer_id, stand_id) values ($1, $2, $3)`,
      [org, buyer, stand],
    );
    await db.query(
      `insert into public.activities (organisation_id, buyer_id, type, summary) values ($1, $2, 'note', 'Private note')`,
      [org, buyer],
    );
    await db.query(
      `insert into public.tasks (organisation_id, buyer_id, title, due_on) values ($1, $2, 'Call back', current_date)`,
      [org, buyer],
    );
    await db.query(
      `insert into public.reservations (organisation_id, stand_id, buyer_id) values ($1, $2, $3)`,
      [org, stand, buyer],
    );
    await db.query(
      `insert into public.bond_referrals (organisation_id, buyer_id) values ($1, $2)`,
      [org, buyer],
    );
    await db.query(
      `insert into public.consent_records (organisation_id, buyer_id, consent_type, granted, wording_version, wording_text)
       values ($1, $2, 'popia_processing', true, 'v1', 'I agree')`,
      [org, buyer],
    );
    await db.query(
      `insert into public.audit_log (organisation_id, action, entity_type) values ($1, 'test', 'buyer')`,
      [org],
    );
  }
});

after(async () => {
  await db.query("rollback");
  await db.end();
});

describe("database safety net", () => {
  it("has row-level security switched on for every table", async () => {
    const { rows } = await db.query(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    assert.deepEqual(rows, [], "these tables have no row-level security");
  });
});

describe("one organisation can't read another's data", () => {
  for (const table of ORG_TABLES) {
    it(`Alpha's owner sees Alpha's ${table} but none of Bravo's`, async () => {
      await as("ownerA", async () => {
        assert.ok((await count(`select count(*) from public.${table} where organisation_id = $1`, [ORG_A])) > 0);
        assert.equal(await count(`select count(*) from public.${table} where organisation_id = $1`, [ORG_B]), 0);
      });
    });

    it(`Bravo's owner sees Bravo's ${table} but none of Alpha's`, async () => {
      await as("ownerB", async () => {
        assert.ok((await count(`select count(*) from public.${table} where organisation_id = $1`, [ORG_B])) > 0);
        assert.equal(await count(`select count(*) from public.${table} where organisation_id = $1`, [ORG_A]), 0);
      });
    });
  }

  it("Alpha's owner can't see Bravo's organisation, team or people", async () => {
    await as("ownerA", async () => {
      assert.equal(await count("select count(*) from public.organisations where id = $1", [ORG_B]), 0);
      assert.equal(await count("select count(*) from public.memberships where organisation_id = $1", [ORG_B]), 0);
      assert.equal(await count("select count(*) from public.profiles where id = $1", [USERS.ownerB]), 0);
    });
  });

  it("a signed-in person with no organisation sees nothing", async () => {
    await as("outsider", async () => {
      for (const table of [...ORG_TABLES, "organisations", "memberships"]) {
        assert.equal(await count(`select count(*) from public.${table}`), 0, table);
      }
    });
  });

  it("an anonymous visitor can't read any table directly", async () => {
    for (const table of [...ORG_TABLES, "organisations", "memberships", "profiles"]) {
      await expectRefused("anon", `select * from public.${table}`);
    }
  });
});

describe("one organisation can't change another's data", () => {
  it("Alpha's owner can't add a buyer to Bravo", async () => {
    await expectRefused(
      "ownerA",
      `insert into public.buyers (organisation_id, full_name) values ($1, 'Sneaky')`,
      [ORG_B],
    );
  });

  it("Alpha's owner can't add a stand to Bravo's development", async () => {
    await expectRefused(
      "ownerA",
      `insert into public.stands (organisation_id, development_id, erf_number) values ($1, $2, '999')`,
      [ORG_B, DEV_B],
    );
  });

  it("Alpha's owner can't attach a note to Bravo's buyer, however it is labelled", async () => {
    // Labelled as Bravo's: refused by row-level security.
    await expectRefused(
      "ownerA",
      `insert into public.activities (organisation_id, buyer_id, type, summary) values ($1, $2, 'note', 'x')`,
      [ORG_B, BUYER_B],
    );
    // Labelled as Alpha's: refused because the buyer isn't Alpha's.
    await expectRefused(
      "ownerA",
      `insert into public.activities (organisation_id, buyer_id, type, summary) values ($1, $2, 'note', 'x')`,
      [ORG_A, BUYER_B],
    );
  });

  it("Alpha's owner can't link an Alpha buyer to a Bravo stand", async () => {
    await expectRefused(
      "ownerA",
      `insert into public.buyer_interests (organisation_id, buyer_id, stand_id) values ($1, $2, $3)`,
      [ORG_A, BUYER_A1, STAND_B],
    );
  });

  it("Alpha's owner can't change or delete Bravo's rows", async () => {
    await as("ownerA", async () => {
      const updates = [
        ["update public.stands set price = 1 where id = $1", STAND_B],
        ["update public.buyers set full_name = 'Changed' where id = $1", BUYER_B],
        ["update public.developments set name = 'Changed' where id = $1", DEV_B],
        ["update public.organisations set name = 'Changed' where id = $1", ORG_B],
        ["delete from public.buyers where id = $1", BUYER_B],
        ["delete from public.stands where id = $1", STAND_B],
      ] as const;
      for (const [sql, target] of updates) {
        const result = await db.query(sql, [target]);
        assert.equal(result.rowCount, 0, sql);
      }
    });
    // Double-check as the database owner that nothing changed.
    assert.equal(await count("select count(*) from public.buyers where id = $1 and full_name = 'Test Buyer 3'", [BUYER_B]), 1);
    assert.equal(await count("select count(*) from public.stands where id = $1 and price = 500000", [STAND_B]), 1);
  });

  it("Alpha's owner can't make themselves a member of Bravo", async () => {
    await expectRefused(
      "ownerA",
      `insert into public.memberships (organisation_id, user_id, role) values ($1, $2, 'owner')`,
      [ORG_B, USERS.ownerA],
    );
  });
});

describe("roles inside an organisation", () => {
  it("a team member sees only the developments, stands and buyers they're assigned to", async () => {
    await as("memberA", async () => {
      assert.equal(await count("select count(*) from public.developments"), 1);
      assert.equal(await count("select count(*) from public.developments where id = $1", [DEV_A1]), 1);
      assert.equal(await count("select count(*) from public.stands where id = $1", [STAND_A2]), 0);
      assert.equal(await count("select count(*) from public.buyers where id = $1", [BUYER_A1]), 1);
      assert.equal(await count("select count(*) from public.buyers where id = $1", [BUYER_A2]), 0);
      assert.equal(await count("select count(*) from public.activities where buyer_id = $1", [BUYER_A2]), 0);
    });
  });

  it("a team member can't change stands or the organisation", async () => {
    await as("memberA", async () => {
      assert.equal((await db.query("update public.stands set price = 1 where id = $1", [STAND_A1])).rowCount, 0);
      assert.equal((await db.query("update public.organisations set name = 'x' where id = $1", [ORG_A])).rowCount, 0);
    });
  });

  it("an owner sees every development in their organisation", async () => {
    await as("ownerA", async () => {
      assert.equal(await count("select count(*) from public.developments"), 2);
      assert.equal(await count("select count(*) from public.buyers"), 2);
    });
  });

  it("the platform admin sees every organisation", async () => {
    await as("admin", async () => {
      assert.equal(await count("select count(*) from public.organisations where id in ($1, $2)", [ORG_A, ORG_B]), 2);
      assert.equal(await count("select count(*) from public.buyers where organisation_id in ($1, $2)", [ORG_A, ORG_B]), 3);
    });
  });

  it("nobody can make themselves a platform admin", async () => {
    await expectRefused("ownerA", "update public.profiles set is_platform_admin = true where id = $1", [USERS.ownerA]);
  });

  it("an owner can't turn their organisation into a demo organisation or change its web address", async () => {
    await expectRefused("ownerA", "update public.organisations set is_demo = true where id = $1", [ORG_A]);
    await expectRefused("ownerA", "update public.organisations set slug = 'new-slug' where id = $1", [ORG_A]);
  });

  it("people can update their own name", async () => {
    await as("ownerA", async () => {
      const result = await db.query("update public.profiles set full_name = 'New Name' where id = $1", [USERS.ownerA]);
      assert.equal(result.rowCount, 1);
    });
  });
});
