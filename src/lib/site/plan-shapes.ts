import type { PlanShape } from "./data";

export type LatLng = [number, number];

const METRES_PER_DEGREE_LAT = 110_574;
const METRES_PER_DEGREE_LNG_AT_EQUATOR = 111_320;

/**
 * Turns real-world stand boundaries (latitude, longitude) into the flat
 * drawing the stand plan uses: metres east (x) and south (y) of the
 * north-west corner of the whole estate. North stays at the top.
 */
export function toPlanShapes(boundaries: Record<string, LatLng[]>): Record<string, PlanShape> {
  const corners = Object.values(boundaries).flat();
  if (corners.length === 0) return {};
  const north = Math.max(...corners.map(([lat]) => lat));
  const west = Math.min(...corners.map(([, lng]) => lng));
  const midLat = (north + Math.min(...corners.map(([lat]) => lat))) / 2;
  const lngScale = METRES_PER_DEGREE_LNG_AT_EQUATOR * Math.cos((midLat * Math.PI) / 180);
  const round = (n: number) => Math.round(n * 10) / 10;

  return Object.fromEntries(
    Object.entries(boundaries).map(([erf, points]) => [
      erf,
      {
        type: "polygon",
        points: points.map(([lat, lng]): [number, number] => [round((lng - west) * lngScale), round((north - lat) * METRES_PER_DEGREE_LAT)]),
      },
    ]),
  );
}
