import React, { useEffect, useState } from 'react';
import { Award, Crown, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { dataService } from '../lib/dataService';
import { Restaurant, SCORE_CATEGORIES } from '../types';

export const BestOfBestPage: React.FC = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);

  useEffect(() => {
    dataService.listRestaurants().then((res) => setRestaurants(res.restaurants));
  }, []);

  const overallChampion = [...restaurants].sort((a, b) => b.total_score - a.total_score)[0];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-50 flex items-center gap-2.5">
          <Award className="w-6 h-6 text-amber-400" />
          <span>Best of the Best — ที่สุดของแต่ละหมวด</span>
        </h1>
        <p className="text-xs sm:text-sm text-stone-400 mt-1">
          คัดเลือกแชมป์คะแนนสูงสุดแยกตามเกณฑ์ทั้ง 7 หมวด และคะแนนรวมสูงสุดตลอดกาล
        </p>
      </div>

      {overallChampion && (
        <Link
          to={`/restaurant/${overallChampion.id}`}
          className="block rounded-3xl overflow-hidden border border-amber-500/40 bg-gradient-to-r from-obsidian-900 to-obsidian-850 shadow-2xl hover:border-amber-400 transition"
        >
          <div className="grid md:grid-cols-2">
            <div className="h-64 md:h-auto bg-obsidian-950">
              {overallChampion.cover_image_url && (
                <img
                  src={overallChampion.cover_image_url}
                  alt={overallChampion.name}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="p-6 sm:p-8 flex flex-col justify-center space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400">
                <Crown className="w-4 h-4" />
                <span>OVERALL CHAMPION (#1)</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                {overallChampion.name}
              </h2>
              <p className="text-sm text-stone-300 leading-relaxed">{overallChampion.notes}</p>
              <div className="pt-2 flex items-center gap-4">
                <div className="text-3xl font-extrabold text-amber-400">
                  {overallChampion.total_score.toFixed(2)}{' '}
                  <span className="text-xs font-normal text-stone-400">/ 10</span>
                </div>
                <span className="text-xs text-stone-400">{overallChampion.area_zone}</span>
              </div>
            </div>
          </div>
        </Link>
      )}

      {/* 7 Category Champions */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SCORE_CATEGORIES.map((cat) => {
          const champ = [...restaurants].sort((a, b) => b[cat.key] - a[cat.key])[0];
          if (!champ) return null;
          return (
            <Link
              key={cat.key}
              to={`/restaurant/${champ.id}`}
              className="rounded-2xl bg-obsidian-900 border border-obsidian-border hover:border-amber-500/40 p-5 space-y-3 transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-400">
                  ที่สุดด้าน: {cat.label}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded bg-obsidian-850 text-stone-300">
                  น้ำหนัก {cat.weightPercent}
                </span>
              </div>
              <div className="text-base font-bold text-stone-100 line-clamp-1">{champ.name}</div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-obsidian-border">
                <span className="text-stone-400">{champ.area_zone}</span>
                <span className="font-extrabold text-amber-300 flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  {champ[cat.key].toFixed(1)} / 10
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
