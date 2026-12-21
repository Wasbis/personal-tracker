// Straight-line distance and a rough travel time (docs/03 section 11, Q-012). Pure functions, no I/O.

export type LatLng = { lat: number; lng: number };

const EARTH_RADIUS_M = 6_371_000;
/** Straight-line distance understates the road distance, so travel time uses this factor (docs/03 section 11). */
export const ROAD_FACTOR = 1.3;
export const DEFAULT_SPEED_KMH = 25;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Haversine distance in whole meters. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h))));
}

/** Rough travel minutes for a straight-line distance, at least 1. */
export function estimateMinutes(meters: number, speedKmh = DEFAULT_SPEED_KMH): number {
  const metersPerMinute = (speedKmh * 1000) / 60;
  return Math.max(1, Math.round((meters * ROAD_FACTOR) / metersPerMinute));
}

/** "850 m" below 1 km, otherwise "2,4 km" (comma decimal, Indonesian). */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return `${(km < 10 ? km.toFixed(1) : String(Math.round(km))).replace(".", ",")} km`;
}

/** Coordinates inside a Google Maps URL: `@lat,lng` or `!3dLAT!4dLNG`. Short links (maps.app.goo.gl) carry none. */
export function parseMapsCoordinates(url: string): LatLng | null {
  const match = url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ?? url.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const point = { lat: Number(match[1]), lng: Number(match[2]) };
  return Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180 ? point : null;
}
