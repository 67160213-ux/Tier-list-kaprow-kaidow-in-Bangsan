export interface DuplicateCandidate {
  id: string;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  status: string;
}

export interface DuplicateMatch {
  restaurant_id: string;
  name: string;
  status: string;
  similarity: number;
  distance_meters: number | null;
  reason: string;
}

export function normalizeThaiRestaurantName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^(ร้านอาหาร|ร้าน|ครัว|ข้าวกะเพรา|กะเพราหมูกรอบ|กะเพรา)/g, '')
    .replace(/[\s\-_()（）"'.,/]+/g, '')
    .trim();
}

function bigrams(str: string): string[] {
  if (str.length < 2) return [str];
  const out: string[] = [];
  for (let i = 0; i < str.length - 1; i++) {
    out.push(str.slice(i, i + 2));
  }
  return out;
}

export function diceSimilarity(a: string, b: string): number {
  const normA = normalizeThaiRestaurantName(a);
  const normB = normalizeThaiRestaurantName(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  if (normA.includes(normB) || normB.includes(normA)) {
    const ratio = Math.min(normA.length, normB.length) / Math.max(normA.length, normB.length);
    return Math.max(0.85, Math.round(ratio * 100) / 100);
  }

  const bgA = bigrams(normA);
  const bgB = bigrams(normB);
  const counts = new Map<string, number>();
  for (const x of bgA) counts.set(x, (counts.get(x) || 0) + 1);

  let intersection = 0;
  for (const y of bgB) {
    const c = counts.get(y) || 0;
    if (c > 0) {
      intersection++;
      counts.set(y, c - 1);
    }
  }
  return Math.round(((2 * intersection) / (bgA.length + bgB.length)) * 100) / 100;
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function findDuplicateRestaurants(
  target: { name: string; latitude?: number | null; longitude?: number | null },
  existing: DuplicateCandidate[]
): { isDuplicate: boolean; matches: DuplicateMatch[] } {
  const matches: DuplicateMatch[] = [];

  for (const item of existing) {
    const sim = diceSimilarity(target.name, item.name);
    let dist: number | null = null;
    if (
      target.latitude !== null &&
      target.latitude !== undefined &&
      target.longitude !== null &&
      target.longitude !== undefined &&
      item.latitude !== null &&
      item.longitude !== null
    ) {
      dist = haversineMeters(target.latitude, target.longitude, item.latitude, item.longitude);
    }

    if (sim >= 0.78) {
      matches.push({
        restaurant_id: item.id,
        name: item.name,
        status: item.status,
        similarity: sim,
        distance_meters: dist,
        reason: sim === 1 ? 'ชื่อร้านตรงกัน 100%' : `ชื่อร้านคล้ายคลึงกันมาก (${Math.round(sim * 100)}%)`,
      });
    } else if (dist !== null && dist <= 80 && sim >= 0.45) {
      matches.push({
        restaurant_id: item.id,
        name: item.name,
        status: item.status,
        similarity: sim,
        distance_meters: dist,
        reason: `พิกัดอยู่ใกล้กันมาก (${dist} เมตร) และชื่อคล้ายกัน`,
      });
    }
  }

  matches.sort((a, b) => b.similarity - a.similarity);
  return {
    isDuplicate: matches.length > 0,
    matches,
  };
}
