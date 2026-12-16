import type { StandStatus } from "@/lib/domain";
import type { PriceListRow } from "./parse";

export type ExistingStand = {
  id: string;
  erfNumber: string;
  phase: string | null;
  streetAddress: string | null;
  sizeM2: number | null;
  price: number | null;
  status: StandStatus;
};

export type StandChange = {
  erfNumber: string;
  standId: string | null; // null for a new stand
  changeType: "added" | "price" | "status" | "size" | "phase" | "address";
  oldValue: string | null;
  newValue: string | null;
};

export type PriceListDiff = {
  changes: StandChange[];
  added: PriceListRow[];
  updated: { stand: ExistingStand; row: PriceListRow }[];
  unchanged: number;
  /** Stands we have that the new list doesn't mention. They are left as they are. */
  missingFromList: ExistingStand[];
};

const text = (value: number | string | null) => (value === null ? null : String(value));

/** Works out what importing a price list would change, without changing anything. */
export function diffPriceList(existing: ExistingStand[], rows: PriceListRow[]): PriceListDiff {
  const byErf = new Map(existing.map((stand) => [stand.erfNumber, stand]));
  const result: PriceListDiff = { changes: [], added: [], updated: [], unchanged: 0, missingFromList: [] };

  for (const row of rows) {
    const stand = byErf.get(row.erfNumber);
    if (!stand) {
      result.added.push(row);
      result.changes.push({
        erfNumber: row.erfNumber,
        standId: null,
        changeType: "added",
        oldValue: null,
        newValue: text(row.price),
      });
      continue;
    }

    const changes: StandChange[] = [];
    const record = (changeType: StandChange["changeType"], oldValue: unknown, newValue: unknown) =>
      changes.push({
        erfNumber: row.erfNumber,
        standId: stand.id,
        changeType,
        oldValue: text(oldValue as string | number | null),
        newValue: text(newValue as string | number | null),
      });

    // An empty cell on the list never wipes out what we already know.
    if (row.price !== null && Number(stand.price) !== row.price) record("price", stand.price, row.price);
    if (row.status !== null && stand.status !== row.status) record("status", stand.status, row.status);
    if (row.sizeM2 !== null && Number(stand.sizeM2) !== row.sizeM2) record("size", stand.sizeM2, row.sizeM2);
    if (row.phase !== null && stand.phase !== row.phase) record("phase", stand.phase, row.phase);
    if (row.streetAddress !== null && stand.streetAddress !== row.streetAddress)
      record("address", stand.streetAddress, row.streetAddress);

    if (changes.length > 0) {
      result.updated.push({ stand, row });
      result.changes.push(...changes);
    } else {
      result.unchanged++;
    }
  }

  const listed = new Set(rows.map((row) => row.erfNumber));
  result.missingFromList = existing.filter((stand) => !listed.has(stand.erfNumber));
  return result;
}
