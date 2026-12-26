export interface LatLngPoint {
  lat: number;
  lng: number;
}

/**
 * Approximate district center coordinates inside Greater Cairo used only to place
 * this app's local seed job and request items on the map (not live Google Places data).
 */
export const DISTRICT_COORDINATES: Record<string, LatLngPoint> = {
  'المعادي': { lat: 29.9602, lng: 31.2569 },
  'مدينة نصر': { lat: 30.0511, lng: 31.3656 },
  'التجمع الخامس': { lat: 30.0074, lng: 31.4913 },
  'مصر الجديدة': { lat: 30.091, lng: 31.3289 },
  'الدقي': { lat: 30.0385, lng: 31.2118 },
  'المهندسين': { lat: 30.0609, lng: 31.2001 },
  'الشيخ زايد': { lat: 30.0444, lng: 30.9854 },
  'حلوان': { lat: 29.8414, lng: 31.3008 },
  'شبرا': { lat: 30.0757, lng: 31.2426 },
  'المقطم': { lat: 30.0159, lng: 31.2981 },
};

/** Default starting location for the craftsman in central Cairo. */
export const DEFAULT_CRAFTSMAN_ORIGIN: LatLngPoint = {
  lat: 30.0258,
  lng: 31.2497,
};

/**
 * Returns a stable approximate coordinate for a district name, with a slight deterministic
 * offset per item index so multiple items in the same district remain individually clickable.
 */
export function getDistrictCoordinates(
  district: string,
  indexKey: string
): LatLngPoint {
  const base = DISTRICT_COORDINATES[district.trim()] ?? DEFAULT_CRAFTSMAN_ORIGIN;
  let hash = 0;
  for (let i = 0; i < indexKey.length; i += 1) {
    hash = (hash * 31 + indexKey.charCodeAt(i)) % 1000;
  }
  const latOffset = ((hash % 17) - 8) * 0.0014;
  const lngOffset = (((hash >> 3) % 17) - 8) * 0.0016;
  return {
    lat: Number((base.lat + latOffset).toFixed(5)),
    lng: Number((base.lng + lngOffset).toFixed(5)),
  };
}

/** Calculates straight-line distance in km between two points (Haversine formula). */
export function haversineDistanceKm(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h =
    s1 * s1 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
