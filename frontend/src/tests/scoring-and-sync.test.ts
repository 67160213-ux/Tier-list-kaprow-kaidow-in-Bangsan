import { describe, expect, it } from 'vitest';
import { calculateWeightedScore, sortRestaurantsByRank } from '../utils/scoring';
import { RestaurantImportArraySchema } from '../utils/validation';
import { DEMO_RESTAURANTS } from '../data/demoData';

describe('7-Category Official Weighted Scoring', () => {
  it('calculates exact weighted average (25+25+15+10+10+10+5 = 100%)', () => {
    const perfect = calculateWeightedScore({
      score_krapao: 10,
      score_crispy_pork: 10,
      score_fried_egg: 10,
      score_rice: 10,
      score_harmony: 10,
      score_value: 10,
      score_cleanliness: 10,
    });
    expect(perfect).toBe(10);

    // 9.4*0.25 (2.35) + 9.5*0.25 (2.375) + 9.2*0.15 (1.38) + 9.0*0.10 (0.9) + 9.3*0.10 (0.93) + 8.8*0.10 (0.88) + 9.0*0.05 (0.45) = 9.265 -> 9.27
    const sample = calculateWeightedScore({
      score_krapao: 9.4,
      score_crispy_pork: 9.5,
      score_fried_egg: 9.2,
      score_rice: 9.0,
      score_harmony: 9.3,
      score_value: 8.8,
      score_cleanliness: 9.0,
    });
    expect(sample).toBe(9.27);
  });

  it('rejects out-of-range scores (< 0 or > 10)', () => {
    expect(() =>
      calculateWeightedScore({
        score_krapao: 10.5,
        score_crispy_pork: 8,
        score_fried_egg: 8,
        score_rice: 8,
        score_harmony: 8,
        score_value: 8,
        score_cleanliness: 8,
      })
    ).toThrow();
  });

  it('sorts restaurants descending by total_score', () => {
    const sorted = sortRestaurantsByRank(DEMO_RESTAURANTS);
    expect(sorted[0].total_score).toBeGreaterThanOrEqual(sorted[1].total_score);
    expect(sorted[1].total_score).toBeGreaterThanOrEqual(sorted[2].total_score);
  });
});

describe('JSON Import & Sync Schema Validation', () => {
  it('validates clean JSON array', () => {
    const parsed = RestaurantImportArraySchema.parse([
      {
        slug: 'test-krapao',
        name: 'ร้านทดสอบ',
        visited_date: '2026-12-19',
        score_krapao: 9,
        score_crispy_pork: 8.5,
        score_fried_egg: 8,
        score_rice: 8,
        score_harmony: 8.5,
        score_value: 8,
        score_cleanliness: 9,
      },
    ]);
    expect(parsed).toHaveLength(1);
  });

  it('rejects invalid date format or invalid score', () => {
    expect(() =>
      RestaurantImportArraySchema.parse([
        {
          slug: 'bad-item',
          name: 'ร้านผิดรูปแบบ',
          visited_date: '19/12/2026',
          score_krapao: 12,
          score_crispy_pork: 8,
          score_fried_egg: 8,
          score_rice: 8,
          score_harmony: 8,
          score_value: 8,
          score_cleanliness: 8,
        },
      ])
    ).toThrow();
  });
});
