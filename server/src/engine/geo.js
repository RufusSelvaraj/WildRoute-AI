// Small geodesy helpers (no dependencies).
const R = 6371008.8; // mean earth radius, metres
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Initial bearing a -> b in degrees (0 = north). */
export function bearing(a, b) {
  const p1 = rad(a.lat);
  const p2 = rad(b.lat);
  const dl = rad(b.lng - a.lng);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

export function destination(p, brg, distM) {
  const d = distM / R;
  const t = rad(brg);
  const p1 = rad(p.lat);
  const l1 = rad(p.lng);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t));
  const l2 =
    l1 +
    Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return { lat: deg(p2), lng: ((deg(l2) + 540) % 360) - 180 };
}

export const angleDiff = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/** Distance in metres from point p to segment a-b (local flat approximation, fine for < 100 km). */
export function distanceToSegment(p, a, b) {
  const mLat = 111320;
  const mLng = 111320 * Math.cos(rad(p.lat));
  const ax = (a.lng - p.lng) * mLng;
  const ay = (a.lat - p.lat) * mLat;
  const bx = (b.lng - p.lng) * mLng;
  const by = (b.lat - p.lat) * mLat;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

export function distanceToPath(p, path) {
  if (path.length === 1) return haversine(p, path[0]);
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const d = distanceToSegment(p, path[i - 1], path[i]);
    if (d < best) best = d;
  }
  return best;
}

export function pathLength(path) {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += haversine(path[i - 1], path[i]);
  return total;
}

/** Walks the path and returns points every stepM metres (plus the final point). */
export function resample(path, stepM) {
  if (path.length === 0) return [];
  const out = [{ lat: path[0].lat, lng: path[0].lng, distM: 0 }];
  let travelled = 0;
  let nextAt = stepM;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const seg = haversine(a, b);
    if (seg === 0) continue;
    while (nextAt <= travelled + seg) {
      const t = (nextAt - travelled) / seg;
      out.push({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t, distM: nextAt });
      nextAt += stepM;
    }
    travelled += seg;
  }
  const last = path[path.length - 1];
  if (out[out.length - 1].distM < travelled) out.push({ lat: last.lat, lng: last.lng, distM: travelled });
  return out;
}

/** Evenly thins a path down to at most max points (keeps first and last). */
export function thin(path, max) {
  if (path.length <= max) return path;
  const out = [];
  const step = (path.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) out.push(path[Math.round(i * step)]);
  return out;
}
