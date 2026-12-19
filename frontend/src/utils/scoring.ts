import { Restaurant, RestaurantScores } from '../types';

export const SCORE_WEIGHTS = {
  score_krapao: 0.25,
  score_crispy_pork: 0.25,
  score_fried_egg: 0.15,
  score_rice: 0.10,
  score_harmony: 0.10,
  score_value: 0.10,
  score_cleanliness: 0.05,
} as const;

/**
 * Computes the official weighted average score (0.00 - 10.00):
 * 25% Krapao + 25% Crispy Pork + 15% Fried Egg + 10% Rice + 10% Harmony + 10% Value + 5% Cleanliness
 */
export function calculateWeightedScore(scores: RestaurantScores): number {
  const entries = Object.entries(SCORE_WEIGHTS) as Array<[keyof RestaurantScores, number]>;
  let sum = 0;

  for (const [key, weight] of entries) {
    const value = scores[key];
    if (typeof value !== 'number' || Number.isNaN(value) || value < 0 || value > 10) {
      throw new Error(`คะแนน "${key}" ต้องอยู่ระหว่าง 0 ถึง 10`);
    }
    sum += value * weight;
  }

  return Math.round((sum + 1e-9) * 100) / 100;
}

export function sortRestaurantsByRank(restaurants: Restaurant[]): Restaurant[] {
  return [...restaurants].sort((a, b) => {
    if (b.total_score !== a.total_score) {
      return b.total_score - a.total_score;
    }
    return b.visited_date.localeCompare(a.visited_date);
  });
}

export function getScoreTierLabel(score: number): {
  grade: string;
  title: string;
  badgeClass: string;
} {
  if (score >= 9.0) {
    return {
      grade: 'S',
      title: 'ระดับตำนาน',
      badgeClass: 'bg-gradient-to-r from-amber-500 to-orange-500 text-stone-950 font-extrabold',
    };
  }
  if (score >= 8.2) {
    return {
      grade: 'A',
      title: 'ยอดเยี่ยม',
      badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold',
    };
  }
  if (score >= 7.2) {
    return {
      grade: 'B',
      title: 'อร่อยแนะนำ',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold',
    };
  }
  if (score >= 6.0) {
    return {
      grade: 'C',
      title: 'มาตรฐานทั่วไป',
      badgeClass: 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-semibold',
    };
  }
  return {
    grade: 'D',
    title: 'ยังไม่ถูกใจ',
    badgeClass: 'bg-stone-700 text-stone-300 font-semibold',
  };
}

export function slugifyRestaurantName(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return ascii || `krapao-${Date.now()}`;
}
