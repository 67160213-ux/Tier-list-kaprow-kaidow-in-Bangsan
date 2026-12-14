import React from 'react';
import { RestaurantScore } from '../types';

interface Props {
  scores: RestaurantScore;
  compact?: boolean;
}

const PILLARS = [
  { key: 'krapao_score' as const, label: 'ผัดกะเพรา', weight: '30%', barClass: 'from-rose-500 to-orange-400' },
  { key: 'crispy_pork_score' as const, label: 'หมูกรอบ', weight: '30%', barClass: 'from-amber-500 to-yellow-400' },
  { key: 'fried_egg_score' as const, label: 'ไข่ดาว', weight: '25%', barClass: 'from-emerald-500 to-teal-400' },
  { key: 'value_score' as const, label: 'ความคุ้มค่า', weight: '15%', barClass: 'from-sky-500 to-cyan-400' },
];

export const ScoreBreakdown: React.FC<Props> = ({ scores, compact = false }) => {
  if (scores.total_score === null || scores.total_score === undefined) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
        ยังไม่มีคะแนนรีวิวจากเจ้าของเว็บไซต์ (ตามกฎระบบ AI จะไม่สร้างคะแนนเอง)
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {!compact && (
        <div className="flex items-baseline justify-between border-b border-arena-border pb-2">
          <span className="text-xs text-slate-400">คะแนนรวมถ่วงน้ำหนักอัตโนมัติ</span>
          <div className="text-2xl font-extrabold text-white">
            {scores.total_score.toFixed(2)}
            <span className="text-xs font-normal text-slate-400"> / 10</span>
          </div>
        </div>
      )}
      <div className={compact ? 'grid grid-cols-2 gap-2' : 'space-y-2'}>
        {PILLARS.map((p) => {
          const val = scores[p.key] ?? 0;
          const pct = Math.min(100, Math.max(0, (val / 10) * 100));
          return (
            <div key={p.key} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">
                  {p.label} <span className="text-slate-500">({p.weight})</span>
                </span>
                <span className="font-semibold text-white">{val.toFixed(1)}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${p.barClass}`}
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
