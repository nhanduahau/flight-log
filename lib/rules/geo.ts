// BR-06 §4.7.3 and §4.7.4
import { EARTH_RADIUS_KM, GC_POINTS } from "./constants";

export interface LatLon { lat: number; lon: number }

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

/** Central angle in radians between two points (haversine). */
function centralAngle(a: LatLon, b: LatLon): number {
  const p1 = a.lat * RAD;
  const p2 = b.lat * RAD;
  const dp = (b.lat - a.lat) * RAD;
  const dl = (b.lon - a.lon) * RAD;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

/** Great-circle km, haversine, R = EARTH_RADIUS_KM, NOT rounded. */
export function haversineKm(a: LatLon, b: LatLon): number {
  return EARTH_RADIUS_KM * centralAngle(a, b);
}

/** haversineKm rounded to 0.1 km (value stored in flights.distance_km). */
export function distanceKm(a: LatLon, b: LatLon): number {
  return Math.round(haversineKm(a, b) * 10) / 10;
}

/** §4.7.4: GC_POINTS points, split into segments where |Δlon| > 180. Returns [] when a == b. Points are [lat, lon] for Leaflet. */
export function greatCircleSegments(a: LatLon, b: LatLon, n: number = GC_POINTS): [number, number][][] {
  const delta = centralAngle(a, b);
  const sinDelta = Math.sin(delta);
  // δ = 0: nothing to draw. δ = π (antipodes): the path is undefined, also nothing to draw.
  if (delta === 0 || Math.abs(sinDelta) < 1e-12) return [];
  const count = Math.max(2, Math.floor(n));
  const p1 = a.lat * RAD, l1 = a.lon * RAD, p2 = b.lat * RAD, l2 = b.lon * RAD;
  const segments: [number, number][][] = [];
  let current: [number, number][] = [];
  let prevLon: number | null = null;
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const A = Math.sin((1 - f) * delta) / sinDelta;
    const B = Math.sin(f * delta) / sinDelta;
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * DEG;
    const lon = Math.atan2(y, x) * DEG;
    if (prevLon !== null && Math.abs(lon - prevLon) > 180) {
      segments.push(current);
      current = [];
    }
    current.push([lat, lon]);
    prevLon = lon;
  }
  segments.push(current);
  return segments;
}

/**
 * Offline base map: Natural Earth rings that cross the antimeridian jump from +180 to -180, which a
 * flat map draws as a band across the world. Walk the ring and add ±360° from each jump on, so the
 * outline stays continuous. Rings reaching below -60° (Antarctica) span every longitude on purpose.
 */
export function unwrapRing(ring: number[][]): number[][] {
  if (ring.length === 0 || Math.min(...ring.map((p) => p[1])) < -60) return ring;
  let offset = 0;
  return ring.map(([lon, lat], i) => {
    if (i > 0) {
      const d = lon - ring[i - 1][0];
      if (d > 180) offset -= 360;
      else if (d < -180) offset += 360;
    }
    return [lon + offset, lat];
  });
}
