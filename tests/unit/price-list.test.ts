import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCsv } from "@/lib/price-list/csv";
import { parsePriceListCsv, parseRand } from "@/lib/price-list/parse";
import { diffPriceList, type ExistingStand } from "@/lib/price-list/diff";

describe("reading a price list", () => {
  it("reads quoted values and semicolon-separated files", () => {
    assert.deepEqual(parseCsv('a,"b, c",d\n1,"say ""hi""",3'), [["a", "b, c", "d"], ["1", 'say "hi"', "3"]]);
    assert.deepEqual(parseCsv("erf;price\r\n1;2\r\n"), [["erf", "price"], ["1", "2"]]);
  });

  it("reads Rand amounts written in different ways", () => {
    assert.equal(parseRand("R 1 250 000"), 1250000);
    assert.equal(parseRand("R1,250,000.00"), 1250000);
    assert.equal(parseRand("439000"), 439000);
    assert.equal(parseRand(""), null);
    assert.ok(Number.isNaN(parseRand("call us")));
  });

  it("copes with a developer's real-world layout: titles, repeated headings and unlabelled status column", () => {
    const { rows, errors } = parsePriceListCsv(readFileSync("tests/fixtures/messy-price-list.csv", "utf8"));
    assert.deepEqual(errors, []);
    assert.equal(rows.length, 4);
    assert.deepEqual(
      rows.map((r) => [r.erfNumber, r.phase, r.developerRef, r.sizeM2, r.price, r.status, r.streetAddress]),
      [
        ["10221", "1A", "38", 290, 439000, null, "4 Pride Drive"],
        ["10473", "1C", "4", 362, 439000, "under_offer", "8 Hale Close"],
        ["10962", "2A", "1081", 338, 499000, "sold", "3 Mercy Close"],
        ["10992", "2A", "1085", 286, 439000, "withdrawn", "22 Mercy Close"],
      ],
    );
  });

  it("reports problems instead of guessing", () => {
    const { errors } = parsePriceListCsv("erf,price,status\n1,abc,available\n2,100,maybe\n2,100,sold\n");
    assert.equal(errors.length, 3);
    assert.match(errors[0], /price "abc"/);
    assert.match(errors[1], /unknown status "maybe"/);
    assert.match(errors[2], /erf 2 appears more than once/);
  });

  it("reads the St Helena Views price list of 11 Dec 2026", () => {
    const { rows, errors } = parsePriceListCsv(readFileSync("data/price-lists/st-helena-views-2026-12-11.csv", "utf8"));
    assert.deepEqual(errors, []);
    assert.equal(rows.length, 275);
    assert.ok(rows.every((r) => r.price !== null && r.sizeM2 !== null));
  });
});

describe("working out what a new price list changes", () => {
  const existing: ExistingStand[] = [
    { id: "s1", erfNumber: "101", phase: "1A", streetAddress: "1 Main Rd", sizeM2: 300, price: 439000, status: "available" },
    { id: "s2", erfNumber: "102", phase: "1A", streetAddress: null, sizeM2: 310, price: 439000, status: "available" },
    { id: "s3", erfNumber: "103", phase: "1A", streetAddress: null, sizeM2: 320, price: 439000, status: "available" },
  ];
  const row = (erfNumber: string, price: number | null, status: ExistingStand["status"] | null) => ({
    line: 1, erfNumber, phase: null, developerRef: null, streetAddress: null, sizeM2: null, price, status,
  });

  it("finds new stands, price and status changes, and stands missing from the list", () => {
    const diff = diffPriceList(existing, [row("101", 459000, null), row("102", 439000, "sold"), row("104", 499000, null)]);
    assert.equal(diff.added.length, 1);
    assert.equal(diff.updated.length, 2);
    assert.equal(diff.unchanged, 0);
    assert.deepEqual(diff.missingFromList.map((s) => s.erfNumber), ["103"]);
    assert.deepEqual(
      diff.changes.map((c) => [c.erfNumber, c.changeType, c.oldValue, c.newValue]),
      [
        ["101", "price", "439000", "459000"],
        ["102", "status", "available", "sold"],
        ["104", "added", null, "499000"],
      ],
    );
  });

  it("never wipes out what we know because a cell is empty", () => {
    const diff = diffPriceList(existing, [row("101", null, null)]);
    assert.equal(diff.changes.length, 0);
    assert.equal(diff.unchanged, 1);
  });
});
