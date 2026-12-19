import React, { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { KrapaoMap } from '../components/KrapaoMap';
import { dataService } from '../lib/dataService';
import { Restaurant } from '../types';

export const MapPage: React.FC = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [minScore, setMinScore] = useState(0);

  useEffect(() => {
    dataService.listRestaurants().then((res) => setRestaurants(res.restaurants));
  }, []);

  const filtered = restaurants.filter((r) => r.total_score >= minScore);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-50 flex items-center gap-2">
            <MapPin className="w-6 h-6 text-amber-400" />
            <span>My Map — แผนที่ร้านกะเพราหมูกรอบ</span>
          </h1>
          <p className="text-xs text-stone-400">
            คลิกหมุดคะแนนเพื่อดูรายละเอียดร้านและเปิดนำทาง Google Maps
          </p>
        </div>

        <select
          value={minScore}
          onChange={(e) => setMinScore(Number(e.target.value))}
          className="px-3 py-2 rounded-xl bg-obsidian-900 border border-obsidian-border text-xs text-stone-200"
        >
          <option value={0}>แสดงทุกร้าน</option>
          <option value={9}>เฉพาะ 9.0+ คะแนน</option>
          <option value={8}>เฉพาะ 8.0+ คะแนน</option>
        </select>
      </div>

      <KrapaoMap restaurants={filtered} />
    </div>
  );
};
