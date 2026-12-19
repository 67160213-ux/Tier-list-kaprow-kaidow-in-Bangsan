import React, { useEffect, useMemo, useState } from 'react';
import { Filter, Search, Trophy } from 'lucide-react';
import { RestaurantCard } from '../components/RestaurantCard';
import { dataService } from '../lib/dataService';
import { Restaurant } from '../types';
import { sortRestaurantsByRank } from '../utils/scoring';

export const RankingPage: React.FC = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [minScore, setMinScore] = useState(0);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  useEffect(() => {
    dataService.listRestaurants().then((res) => {
      setRestaurants(sortRestaurantsByRank(res.restaurants));
    });
  }, []);

  const zones = useMemo(() => {
    const set = new Set(restaurants.map((r) => r.area_zone).filter(Boolean));
    return ['ALL', ...Array.from(set)];
  }, [restaurants]);

  const filtered = useMemo(() => {
    return restaurants.filter((r) => {
      if (onlyFavorites && !r.is_favorite) return false;
      if (r.total_score < minScore) return false;
      if (zoneFilter !== 'ALL' && r.area_zone !== zoneFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.name.toLowerCase().includes(q) ||
        r.area_zone.toLowerCase().includes(q) ||
        r.address.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q)
      );
    });
  }, [restaurants, search, zoneFilter, minScore, onlyFavorites]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-50 flex items-center gap-2.5">
          <Trophy className="w-6 h-6 text-amber-400" />
          <span>My Ranking — จัดอันดับตามคะแนนรวม</span>
        </h1>
        <p className="text-xs sm:text-sm text-stone-400 mt-1">
          เรียงลำดับจากคะแนนเฉลี่ยถ่วงน้ำหนัก 7 หมวด (มากไปน้อย) พร้อมระบบค้นหาและกรอง
        </p>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อร้าน, ย่าน, บันทึก..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-stone-100 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-stone-400 shrink-0" />
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-stone-200 focus:outline-none focus:border-amber-500"
          >
            {zones.map((z) => (
              <option key={z} value={z}>
                {z === 'ALL' ? 'ทุกโซนพื้นที่' : z}
              </option>
            ))}
          </select>
        </div>

        <select
          value={minScore}
          onChange={(e) => setMinScore(Number(e.target.value))}
          className="px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-stone-200 focus:outline-none focus:border-amber-500"
        >
          <option value={0}>คะแนนรวม: ทั้งหมด</option>
          <option value={9}>9.0+ (ระดับตำนาน)</option>
          <option value={8}>8.0+ (ยอดเยี่ยม)</option>
          <option value={7}>7.0+ (อร่อยแนะนำ)</option>
        </select>

        <button
          type="button"
          onClick={() => setOnlyFavorites((v) => !v)}
          className={`px-3 py-2.5 rounded-xl border font-semibold transition ${
            onlyFavorites
              ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
              : 'bg-obsidian-950 border-obsidian-border text-stone-300 hover:text-white'
          }`}
        >
          {onlyFavorites ? '♥ เฉพาะร้านโปรด' : '♡ กรองเฉพาะร้านโปรด'}
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-10 text-center text-sm text-stone-400">
          ไม่พบร้านที่ตรงกับเงื่อนไขการค้นหา
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((r, idx) => (
            <RestaurantCard key={r.id} restaurant={r} rank={idx + 1} />
          ))}
        </div>
      )}
    </div>
  );
};
