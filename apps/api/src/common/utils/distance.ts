/**
 * Haversine distance formula — ported from apps/mobile/lib/utils.ts.
 * Returns the great-circle distance between two points (in kilometres).
 */

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

export function calculateDistanceKm(
  origin: { lat: number; lon: number },
  destination: { lat: number; lon: number },
): number {
  const EARTH_RADIUS_KM = 6371;

  const dLat = toRadians(destination.lat - origin.lat);
  const dLon = toRadians(destination.lon - origin.lon);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(origin.lat)) *
      Math.cos(toRadians(destination.lat)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}
