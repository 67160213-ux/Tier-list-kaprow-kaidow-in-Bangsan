import { z } from 'zod';

export const SCORE_WEIGHTS = {
  krapao: 0.30,
  crispyPork: 0.30,
  friedEgg: 0.25,
  value: 0.15,
} as const;

export const ScoreInputSchema = z.object({
  krapao_score: z.number().min(0).max(10).nullable(),
  crispy_pork_score: z.number().min(0).max(10).nullable(),
  fried_egg_score: z.number().min(0).max(10).nullable(),
  value_score: z.number().min(0).max(10).nullable(),
});

export type ScoreInput = z.infer<typeof ScoreInputSchema>;

export interface ComputedRestaurantScore extends ScoreInput {
  total_score: number | null;
  scored_by: 'owner' | 'owner_authorized_external' | null;
  updated_at: string;
}

/**
 * Official Formula:
 * Total Score = (Krapao * 0.30) + (Crispy Pork * 0.30) + (Fried Egg * 0.25) + (Value * 0.15)
 */
export function calculateTotalScore(scores: ScoreInput): number | null {
  const { krapao_score, crispy_pork_score, fried_egg_score, value_score } = scores;
  if (
    krapao_score === null ||
    crispy_pork_score === null ||
    fried_egg_score === null ||
    value_score === null
  ) {
    return null;
  }

  for (const val of [krapao_score, crispy_pork_score, fried_egg_score, value_score]) {
    if (val < 0 || val > 10 || Number.isNaN(val)) {
      throw new Error('คะแนนแต่ละหมวดต้องอยู่ระหว่าง 0 ถึง 10 เท่านั้น');
    }
  }

  const weighted =
    krapao_score * SCORE_WEIGHTS.krapao +
    crispy_pork_score * SCORE_WEIGHTS.crispyPork +
    fried_egg_score * SCORE_WEIGHTS.friedEgg +
    value_score * SCORE_WEIGHTS.value;

  // epsilon avoids binary float errors (e.g. 9.425 → 9.42); round half-up to 2 decimals
  return Math.round((weighted + 1e-9) * 100) / 100;
}

export function suggestTierFromTotalScore(
  totalScore: number | null
): 'S' | 'A' | 'B' | 'C' | 'D' | 'UNRANKED' {
  if (totalScore === null) return 'UNRANKED';
  if (totalScore >= 9.0) return 'S';
  if (totalScore >= 8.3) return 'A';
  if (totalScore >= 7.5) return 'B';
  if (totalScore >= 6.5) return 'C';
  return 'D';
}
