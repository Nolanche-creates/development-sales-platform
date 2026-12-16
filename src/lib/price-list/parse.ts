import { parseCsv } from "./csv";
import { STAND_STATUSES, type StandStatus } from "@/lib/domain";

/** One stand as read from a developer's price list. */
export type PriceListRow = {
  line: number; // line number in the file, for error messages
  erfNumber: string;
  phase: string | null;
  developerRef: string | null;
  streetAddress: string | null;
  sizeM2: number | null;
  price: number | null;
  status: StandStatus | null; // null when the row has no status
};

export type ParseResult = {
  rows: PriceListRow[];
  errors: string[];
};

// Column headings we recognise, after lower-casing and removing punctuation.
const COLUMN_ALIASES: Record<keyof Omit<PriceListRow, "line">, string[]> = {
  erfNumber: ["erf", "erf no", "erf number", "erf nr", "stand", "stand no", "stand number", "plot", "plot no", "plot number"],
  phase: ["phase", "fase"],
  developerRef: ["id", "developer id", "developer ref", "ref", "reference", "stand id"],
  streetAddress: ["address", "street", "street address", "adres"],
  sizeM2: ["size", "size m2", "size m²", "extent", "extent m2", "m2", "m²", "sqm", "area", "area m2", "erf size", "plot size", "stand size"],
  price: ["price", "plot price", "stand price", "erf price", "selling price", "price incl vat", "price r", "amount"],
  status: ["status", "availability", "available"],
};

const STATUS_ALIASES: Record<string, StandStatus> = {
  available: "available",
  avail: "available",
  open: "available",
  "for sale": "available",
  reserved: "reserved",
  res: "reserved",
  "on hold": "reserved",
  hold: "reserved",
  "under offer": "under_offer",
  "under_offer": "under_offer",
  uo: "under_offer",
  offer: "under_offer",
  pending: "under_offer",
  sold: "sold",
  withdrawn: "withdrawn",
  "not available": "withdrawn",
  "n/a": "withdrawn",
};

function normaliseHeading(value: string): string {
  return value
    .toLowerCase()
    .replace(/[()[\]#.:_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Reads "R 1 250 000", "R1,250,000.00" or "1250000" as 1250000. */
export function parseRand(value: string): number | null {
  const cleaned = value.replace(/[Rr\s ]/g, "").replace(/,(?=\d{3}(\D|$))/g, "");
  if (cleaned === "" || cleaned === "-") return null;
  const number = Number(cleaned.replace(",", "."));
  return Number.isFinite(number) ? number : NaN;
}

function parseSize(value: string): number | null {
  const cleaned = value.replace(/m²|m2|sqm/gi, "").replace(/[\s ]/g, "").replace(",", ".");
  if (cleaned === "" || cleaned === "-") return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : NaN;
}

export function parseStatus(value: string): StandStatus | null | undefined {
  const key = value.toLowerCase().replace(/\s+/g, " ").trim();
  if (key === "") return null;
  if ((STAND_STATUSES as readonly string[]).includes(key)) return key as StandStatus;
  return STATUS_ALIASES[key]; // undefined = not recognised
}

/** Turns the text of a CSV price list into stand rows, with friendly errors. */
export function parsePriceListCsv(text: string): ParseResult {
  const table = parseCsv(text);
  const errors: string[] = [];
  if (table.length === 0) return { rows: [], errors: ["The file is empty."] };

  // The heading row is the first row that names an erf/stand column.
  const headerIndex = table.findIndex((row) =>
    row.some((cell) => COLUMN_ALIASES.erfNumber.includes(normaliseHeading(cell))),
  );
  if (headerIndex === -1) {
    return { rows: [], errors: ["Couldn't find a heading row with an erf or stand number column."] };
  }

  const headings = table[headerIndex].map(normaliseHeading);
  const columnOf = (field: keyof typeof COLUMN_ALIASES) =>
    headings.findIndex((h) => COLUMN_ALIASES[field].includes(h));
  const columns = {
    erfNumber: columnOf("erfNumber"),
    phase: columnOf("phase"),
    developerRef: columnOf("developerRef"),
    streetAddress: columnOf("streetAddress"),
    sizeM2: columnOf("sizeM2"),
    price: columnOf("price"),
    status: columnOf("status"),
  };
  if (columns.price === -1) errors.push("Couldn't find a price column.");

  const rows: PriceListRow[] = [];
  const seen = new Set<string>();
  table.slice(headerIndex + 1).forEach((cells, i) => {
    const line = headerIndex + i + 2;
    const cell = (index: number) => (index >= 0 ? (cells[index] ?? "").trim() : "");
    const erfNumber = cell(columns.erfNumber).replace(/^(erf|stand|plot)\s*/i, "");
    if (erfNumber === "") return; // blank, title or totals row
    if (COLUMN_ALIASES.erfNumber.includes(normaliseHeading(erfNumber))) return; // repeated heading row

    if (seen.has(erfNumber)) {
      errors.push(`Line ${line}: erf ${erfNumber} appears more than once.`);
      return;
    }
    seen.add(erfNumber);

    const price = columns.price >= 0 ? parseRand(cell(columns.price)) : null;
    const sizeM2 = columns.sizeM2 >= 0 ? parseSize(cell(columns.sizeM2)) : null;
    let status = columns.status >= 0 ? parseStatus(cell(columns.status)) : null;
    // Many developer price lists put "Sold" or "Under offer" in a column with
    // no heading. Look for a recognised status word in any unlabelled column.
    if (status === null) {
      const used = new Set(Object.values(columns));
      for (let index = 0; index < cells.length; index++) {
        if (used.has(index) || (headings[index] ?? "") !== "") continue;
        const found = parseStatus(cell(index));
        if (found) {
          status = found;
          break;
        }
      }
    }

    if (Number.isNaN(price)) errors.push(`Line ${line}: couldn't read the price "${cell(columns.price)}".`);
    if (Number.isNaN(sizeM2)) errors.push(`Line ${line}: couldn't read the size "${cell(columns.sizeM2)}".`);
    if (status === undefined) errors.push(`Line ${line}: unknown status "${cell(columns.status)}".`);

    rows.push({
      line,
      erfNumber,
      phase: cell(columns.phase) || null,
      developerRef: cell(columns.developerRef) || null,
      streetAddress: cell(columns.streetAddress) || null,
      sizeM2: Number.isNaN(sizeM2) ? null : sizeM2,
      price: Number.isNaN(price) ? null : price,
      status: status ?? null,
    });
  });

  if (rows.length === 0) errors.push("No stands found under the heading row.");
  return { rows, errors };
}
