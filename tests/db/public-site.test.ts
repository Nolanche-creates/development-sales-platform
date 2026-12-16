/**
 * Proves the public website can only ever see what buyers may see, and that
 * registrations are recorded correctly.
 *
 * Builds its own development inside a transaction that is rolled back.
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

const ORG = "f0000000-0000-4000-8000-000000000001";
const OWNER = "f1000000-0000-4000-8000-000000000001";
const DEV = "f2000000-0000-4000-8000-000000000001";
const CLOSED_DEV = "f2000000-0000-4000-8000-000000000002";
const AVAILABLE = "f3000000-0000-4000-8000-000000000001";
const SOLD = "f3000000-0000-4000-8000-000000000002";
const OPTION = "f4000000-0000-4000-8000-000000000001";

const db = new Client({ connectionString: DATABASE_URL });

async function asRole<T>(role: "anon" | "authenticated" | "service_role", fn: () => Promise<T>): Promise<T> {
  await db.query("savepoint s");
  try {
    await db.query(`set local role ${role}`);
    const result = await fn();
    await db.query("release savepoint s");
    await db.query("reset role");
    return result;
  } catch (error) {
    await db.query("rollback to savepoint s");
    await db.query("reset role");
    throw error;
  }
}

const register = (overrides: Partial<Record<string, unknown>> = {}) => {
  const args = {
    site: "test-site",
    full_name: "Test Buyer",
    phone: "+27825550000",
    email: "buyer@test.example.com",
    stand_ids: [AVAILABLE],
    house_option_ids: [OPTION],
    message: "Hello",
    popia_wording: "I agree",
    popia_version: "test-v1",
    hello_bond: true,
    hello_bond_wording: "Hello Bond wording",
    ...overrides,
  };
  return db.query(
    `select public.register_interest($1, $2, $3, $4, $5::uuid[], $6::uuid[], $7, $8, $9, $10, $11) as r`,
    Object.values(args),
  );
};

before(async () => {
  await db.connect();
  await db.query("begin");
  await db.query("insert into auth.users (id, email) values ($1, 'owner@test.example.com')", [OWNER]);
  await db.query(
    `insert into public.organisations (id, name, slug, brand_settings) values ($1, 'Test Realty', 'test-realty', '{"brokerage":"Test Brokerage"}')`,
    [ORG],
  );
  await db.query("insert into public.memberships (organisation_id, user_id, role) values ($1, $2, 'owner')", [ORG, OWNER]);
  await db.query(
    `insert into public.developments (id, organisation_id, name, public_name, developer_name, slug, subdomain, status)
     values ($1, $3, 'Internal Name', 'Test Views', 'Secret Seller (Pty) Ltd', 'test-site', 'testviews.example.com', 'live'),
            ($2, $3, 'Closed', 'Closed Views', null, 'closed-site', null, 'closed')`,
    [DEV, CLOSED_DEV, ORG],
  );
  await db.query(
    `insert into public.stands (id, organisation_id, development_id, erf_number, price, status, internal_flag, internal_flag_reason, street_address, developer_ref)
     values ($1, $3, $4, '1001', 450000, 'available', true, 'Secret reason', '1 Secret Street', 'DEV-1'),
            ($2, $3, $4, '1002', 450000, 'sold', false, null, '2 Secret Street', 'DEV-2')`,
    [AVAILABLE, SOLD, ORG, DEV],
  );
  await db.query(
    `insert into public.house_options (id, organisation_id, development_id, name, bedrooms) values ($1, $2, $3, 'Option A', 2)`,
    [OPTION, ORG, DEV],
  );
});

after(async () => {
  await db.query("rollback");
  await db.end();
});

describe("what the public website can see", () => {
  it("finds a development by slug or by its web address", async () => {
    await asRole("anon", async () => {
      const bySlug = await db.query("select public.site_development('test-site') as d");
      const byHost = await db.query("select public.site_development('TestViews.example.com') as d");
      assert.equal(bySlug.rows[0].d.public_name, "Test Views");
      assert.equal(byHost.rows[0].d.id, DEV);
    });
  });

  it("never reveals the seller, the internal name or internal settings", async () => {
    await asRole("anon", async () => {
      const { rows } = await db.query("select public.site_development('test-site')::text as d");
      assert.doesNotMatch(rows[0].d, /Secret Seller|Internal Name|developer_name/);
    });
  });

  it("shows only stands with a public status (available by default)", async () => {
    await asRole("anon", async () => {
      const { rows } = await db.query("select * from public.site_stands('test-site')");
      assert.deepEqual(rows.map((r) => r.erf_number), ["1001"]);
    });
  });

  it("never reveals the critical-list flag, its reason, addresses or the developer's reference", async () => {
    await asRole("anon", async () => {
      const { rows, fields } = await db.query("select * from public.site_stands('test-site')");
      const columns = fields.map((f) => f.name);
      for (const hidden of ["internal_flag", "internal_flag_reason", "street_address", "developer_ref", "notes"]) {
        assert.ok(!columns.includes(hidden), `${hidden} must not be public`);
      }
      assert.doesNotMatch(JSON.stringify(rows), /Secret/);
    });
  });

  it("follows the development's setting for which statuses are public", async () => {
    await db.query(
      `update public.developments set public_settings = public_settings || '{"visible_stand_statuses":["available","sold"]}' where id = $1`,
      [DEV],
    );
    await asRole("anon", async () => {
      const { rows } = await db.query("select erf_number from public.site_stands('test-site') order by 1");
      assert.deepEqual(rows.map((r) => r.erf_number), ["1001", "1002"]);
    });
    await db.query(
      `update public.developments set public_settings = public_settings || '{"visible_stand_statuses":["available"]}' where id = $1`,
      [DEV],
    );
  });

  it("hides closed developments completely", async () => {
    await asRole("anon", async () => {
      assert.equal((await db.query("select public.site_development('closed-site') as d")).rows[0].d, null);
    });
  });

  it("keeps draft sites and sites not yet launched out of search engines", async () => {
    await asRole("anon", async () => {
      const { rows } = await db.query("select public.site_development('test-site') as d");
      assert.equal(rows[0].d.noindex, true); // live, but noindex is still on (the default)
    });
  });

  it("still gives anonymous visitors no direct access to any table", async () => {
    await assert.rejects(asRole("anon", () => db.query("select * from public.stands")), /permission denied/);
  });
});

describe("registering interest from the website", () => {
  it("can't be called by visitors or signed-in users directly, only by the server", async () => {
    await assert.rejects(asRole("anon", () => register()), /permission denied/);
    await assert.rejects(asRole("authenticated", () => register()), /permission denied/);
  });

  it("creates the buyer, assigned to the owner, with interests, timeline, consent and a Hello Bond referral", async () => {
    const r = (await asRole("service_role", () => register())).rows[0].r;
    assert.equal(r.is_new, true);
    assert.equal(r.assigned_agent_id, OWNER);
    assert.equal(r.hello_bond_referred, true);

    const buyer = (await db.query("select * from public.buyers where id = $1", [r.buyer_id])).rows[0];
    assert.equal(buyer.source, "website");
    assert.equal(buyer.stage, "new");
    assert.equal(buyer.phone, "+27825550000");

    const count = async (table: string) =>
      Number((await db.query(`select count(*) from public.${table} where buyer_id = $1`, [r.buyer_id])).rows[0].count);
    assert.equal(await count("buyer_interests"), 2);
    assert.equal(await count("consent_records"), 2);
    assert.equal(await count("bond_referrals"), 1);
    assert.ok((await count("activities")) >= 3);
  });

  it("links a returning buyer by phone number, however it's written, instead of creating a second one", async () => {
    const r = (await asRole("service_role", () => register({ phone: "082 555 0000", email: null }))).rows[0].r;
    assert.equal(r.is_new, false);
    assert.equal(r.hello_bond_referred, false, "one open referral per buyer");
    const buyers = await db.query("select count(*) from public.buyers where organisation_id = $1", [ORG]);
    assert.equal(Number(buyers.rows[0].count), 1);
  });

  it("links a returning buyer by email address", async () => {
    const r = (await asRole("service_role", () => register({ phone: null, email: "BUYER@test.example.com" }))).rows[0].r;
    assert.equal(r.is_new, false);
  });

  it("does not record the Hello Bond consent or referral when the box isn't ticked", async () => {
    const r = (
      await asRole("service_role", () => register({ phone: "+27825559999", email: "other@test.example.com", hello_bond: false }))
    ).rows[0].r;
    const consents = await db.query("select consent_type from public.consent_records where buyer_id = $1", [r.buyer_id]);
    assert.deepEqual(consents.rows.map((c) => c.consent_type), ["popia_processing"]);
    const referrals = await db.query("select count(*) from public.bond_referrals where buyer_id = $1", [r.buyer_id]);
    assert.equal(Number(referrals.rows[0].count), 0);
  });

  it("ignores stands the public can't see and stands from other developments", async () => {
    const r = (
      await asRole("service_role", () =>
        register({ phone: "+27825558888", email: "third@test.example.com", stand_ids: [SOLD], house_option_ids: [] }),
      )
    ).rows[0].r;
    const interests = await db.query("select count(*) from public.buyer_interests where buyer_id = $1", [r.buyer_id]);
    assert.equal(Number(interests.rows[0].count), 0);
  });
});
