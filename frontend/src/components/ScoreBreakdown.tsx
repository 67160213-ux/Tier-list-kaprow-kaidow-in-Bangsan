import React from 'react';
import { RestaurantScores, SCORE_CATEGORIES } from '../types';

interface Props {
  scores: RestaurantScores;
  totalScore: number;
  compact?: boolean;
}

export const ScoreBreakdown: React.FC<Props> = ({ scores, totalScore, compact = false }) => {
  return (
    <div className="space-y-3">
      {!compact && (
        <div className="flex items-baseline justify-between border-b border-obsidian-border pb-3">
          <div>
            <div className="text-xs text-stone-400">คะแนนเฉลี่ยถ่วงน้ำหนัก (Weighted Average)</div>
            <div className="text-[11px] text-stone-500">คำนวณอัตโนมัติจาก 7 หมวดประเมิน</div>
          </div>
          <div className="text-3xl font-extrabold text-amber-400">
            {totalScore.toFixed(2)}
            <span className="text-xs font-normal text-stone-400"> / 10</span>
          </div>
        </div>
      )}

      <div className={compact ? 'grid grid-cols-2 gap-2.5' : 'space-y-2.5'}>
        {SCORE_CATEGORIES.map((cat) => {
          const val = scores[cat.key];
          const pct = Math.min(100, Math.max(0, (val / 10) * 100));
          return (
            <div key={cat.key} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-stone-300">
                  {cat.label}{' '}
                  <span className="text-stone-500 text-[11px]">({cat.weightPercent})</span>
                </span>
                <span className="font-bold text-stone-100">{val.toFixed(1)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-obsidian-800 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${cat.accentClass}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
