import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatArea, formatDate, formatDateTime, formatPhone, formatRand, normalisePhone } from "@/lib/format";

const sp = " "; // non-breaking space, so "R1 250 000" never wraps across lines

describe("South African formats", () => {
  it("shows Rand as R1 250 000", () => {
    assert.equal(formatRand(1250000), `R1${sp}250${sp}000`);
    assert.equal(formatRand("439000.00"), `R439${sp}000`);
    assert.equal(formatRand(999), "R999");
    assert.equal(formatRand(1250000.5), `R1${sp}250${sp}000,50`);
    assert.equal(formatRand(null), "");
  });

  it("shows dates as 16 Dec 2026 in South African time", () => {
    assert.equal(formatDate("2026-12-16"), "16 Dec 2026");
    // 23:30 UTC on the 15th is already the 16th in Johannesburg.
    assert.equal(formatDate(new Date("2026-12-15T23:30:00Z")), "16 Dec 2026");
    assert.equal(formatDateTime("2026-12-16T12:30:00Z"), "16 Dec 2026, 14:30");
  });

  it("shows areas in m²", () => {
    assert.equal(formatArea(1250), `1${sp}250${sp}m²`);
    assert.equal(formatArea("290.00"), `290${sp}m²`);
  });

  it("understands phone numbers written in different ways", () => {
    for (const input of ["082 123 4567", "0821234567", "+27 82 123 4567", "27821234567", "0027 82 123 4567", "(082) 123-4567"]) {
      assert.equal(normalisePhone(input), "+27821234567", input);
    }
    assert.equal(normalisePhone("12345"), null);
    assert.equal(formatPhone("+27821234567"), "082 123 4567");
    assert.equal(formatPhone("0821234567", "international"), "+27 82 123 4567");
  });
});
