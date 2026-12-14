import React, { useEffect, useMemo, useState } from 'react';
import { GraduationCap, MapPin } from 'lucide-react';
import { apiClient } from '../api/client';
import { BangsaenMap } from '../components/BangsaenMap';
import { RANKED_TIERS, Restaurant, TierLevel } from '../types';

export const MapPage: React.FC = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedTier, setSelectedTier] = useState<TierLevel | 'ALL'>('ALL');
  const [nearBurapha, setNearBurapha] = useState(false);
  const [radiusKm, setRadiusKm] = useState(1.6);

  useEffect(() => {
    apiClient.getRestaurants(false).then((res) => setRestaurants(res.restaurants));
  }, []);

  const filtered = useMemo(
    () => restaurants.filter((r) => selectedTier === 'ALL' || r.tier === selectedTier),
    [restaurants, selectedTier]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <MapPin className="w-6 h-6 text-rose-400" />
            <span>แผนที่ร้านข้าวกะเพราหมูกรอบบางแสน (Leaflet + OpenStreetMap)</span>
          </h1>
          <p className="text-xs text-slate-400">
            คลิกหมุดเพื่อดูคะแนนและเปิด Google Maps • รองรับการค้นหาร้านใกล้มหาวิทยาลัยบูรพา
          </p>
        </div>
      </div>

      {/* Map Controls */}
      <div className="rounded-2xl bg-arena-card border border-arena-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400 mr-1">กรองตาม Tier:</span>
          {(['ALL', ...RANKED_TIERS] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedTier(t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                selectedTier === t
                  ? 'bg-rose-600 text-white'
                  : 'bg-arena-bg text-slate-300 border border-arena-border hover:text-white'
              }`}
            >
              {t === 'ALL' ? 'ทุก Tier' : `${t} Tier`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setNearBurapha((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
              nearBurapha
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/20'
                : 'bg-arena-bg text-amber-300 border-amber-500/40 hover:bg-amber-500/10'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>{nearBurapha ? 'กำลังแสดงเฉพาะใกล้ ม.บูรพา' : 'ค้นหาร้านใกล้ ม.บูรพา'}</span>
          </button>

          {nearBurapha && (
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>รัศมี: {radiusKm.toFixed(1)} กม.</span>
              <input
                type="range"
                min={0.8}
                max={3.5}
                step={0.2}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                className="accent-amber-400"
              />
            </div>
          )}
        </div>
      </div>

      <BangsaenMap
        restaurants={filtered}
        nearBuraphaOnly={nearBurapha}
        radiusKm={radiusKm}
      />
    </div>
  );
};
