import { toPng } from 'html-to-image';
import { Restaurant } from '../types';

/**
 * Official Scoring Formula:
 * Total Score = (Krapao * 0.30) + (Crispy Pork * 0.30) + (Fried Egg * 0.25) + (Value * 0.15)
 */
export function calculateOfficialTotalScore(
  krapao: number | null | undefined,
  crispyPork: number | null | undefined,
  friedEgg: number | null | undefined,
  value: number | null | undefined
): number | null {
  if (
    krapao === null ||
    krapao === undefined ||
    crispyPork === null ||
    crispyPork === undefined ||
    friedEgg === null ||
    friedEgg === undefined ||
    value === null ||
    value === undefined
  ) {
    return null;
  }
  const raw = krapao * 0.3 + crispyPork * 0.3 + friedEgg * 0.25 + value * 0.15;
  return Math.round((raw + 1e-9) * 100) / 100;
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export async function exportBoardAsPng(element: HTMLElement, filename = 'bangsaen-krapao-tier-list.png') {
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: '#090D16',
  });
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
}

export function exportRestaurantsToCsv(restaurants: Restaurant[], filename = 'bangsaen-krapao-restaurants.csv') {
  const headers = [
    'ID',
    'ชื่อร้าน',
    'Tier',
    'ลำดับใน Tier',
    'คะแนนรวม',
    'คะแนนกะเพรา (30%)',
    'คะแนนหมูกรอบ (30%)',
    'คะแนนไข่ดาว (25%)',
    'คะแนนความคุ้มค่า (15%)',
    'ราคา',
    'เวลาเปิด-ปิด',
    'ที่อยู่',
    'Latitude',
    'Longitude',
    'Google Maps URL',
    'วันที่เข้าร้าน',
    'แหล่งที่มาข้อมูล',
    'สถานะ',
  ];

  const escapeCsv = (val: unknown) => {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = restaurants.map((r) =>
    [
      r.id,
      r.name,
      r.tier,
      r.rank_order,
      r.scores.total_score ?? '',
      r.scores.krapao_score ?? '',
      r.scores.crispy_pork_score ?? '',
      r.scores.fried_egg_score ?? '',
      r.scores.value_score ?? '',
      r.price_range,
      r.opening_hours ?? '',
      r.address,
      r.latitude ?? '',
      r.longitude ?? '',
      r.google_maps_url,
      r.visited_date ?? '',
      r.data_source,
      r.status,
    ]
      .map(escapeCsv)
      .join(',')
  );

  // Prepend UTF-8 BOM for Thai characters in Excel
  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function encodeBoardShareUrl(restaurants: Restaurant[]): string {
  const compact = restaurants
    .filter((r) => r.status === 'published' && r.tier !== 'UNRANKED')
    .map((r) => `${r.tier}:${r.name}(${r.scores.total_score ?? '-'})`)
    .join('|');
  const url = new URL(window.location.href);
  url.hash = `#/board?shared=${encodeURIComponent(btoa(unescape(encodeURIComponent(compact))))}`;
  return url.toString();
}
