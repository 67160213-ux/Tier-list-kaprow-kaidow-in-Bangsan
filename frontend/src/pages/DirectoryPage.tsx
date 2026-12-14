import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, MapPin, PlusCircle, Search, Star, Trash2 } from 'lucide-react';
import { apiClient } from '../api/client';
import { RANKED_TIERS, Restaurant, TIER_CONFIG, TierLevel } from '../types';

export const DirectoryPage: React.FC = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<TierLevel | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<'total' | 'crispy_pork' | 'krapao' | 'value'>('total');

  const loadData = () => {
    apiClient.getRestaurants(true).then((res) => setRestaurants(res.restaurants));
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    return restaurants
      .filter((r) => {
        if (tierFilter !== 'ALL' && r.tier !== tierFilter) return false;
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          r.address.toLowerCase().includes(q) ||
          r.personal_notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'crispy_pork') {
          return (b.scores.crispy_pork_score || 0) - (a.scores.crispy_pork_score || 0);
        }
        if (sortBy === 'krapao') {
          return (b.scores.krapao_score || 0) - (a.scores.krapao_score || 0);
        }
        if (sortBy === 'value') {
          return (b.scores.value_score || 0) - (a.scores.value_score || 0);
        }
        return (b.scores.total_score || 0) - (a.scores.total_score || 0);
      });
  }, [restaurants, search, tierFilter, sortBy]);

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`ยืนยันการลบร้าน "${name}" ออกจากระบบ?`)) return;
    try {
      await apiClient.deleteRestaurant(id);
      loadData();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white">คลังร้านข้าวกะเพราหมูกรอบบางแสน</h1>
          <p className="text-xs text-slate-400">ค้นหา กรองตามระดับ Tier เปรียบเทียบคะแนนรายหมวด และแก้ไขข้อมูลร้าน</p>
        </div>
        <Link
          to="/add"
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <PlusCircle className="w-4 h-4" />
          <span>เพิ่มร้านใหม่</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-arena-card border border-arena-border p-4 grid sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อร้าน, ซอยสดใส, วอนนภา, หลัง ม.บูรพา..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-xs text-white focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['ALL', ...RANKED_TIERS, 'UNRANKED'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTierFilter(t)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                tierFilter === t
                  ? 'bg-rose-600 text-white'
                  : 'bg-arena-bg text-slate-400 hover:text-white border border-arena-border'
              }`}
            >
              {t === 'ALL' ? 'ทั้งหมด' : t === 'UNRANKED' ? 'Unranked' : `${t} Tier`}
            </button>
          ))}
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-xs text-slate-200 focus:outline-none focus:border-rose-500"
        >
          <option value="total">เรียงตาม: คะแนนรวมสูงสุด</option>
          <option value="crispy_pork">เรียงตาม: คะแนนหมูกรอบสูงสุด (30%)</option>
          <option value="krapao">เรียงตาม: คะแนนผัดกะเพราสูงสุด (30%)</option>
          <option value="value">เรียงตาม: ความคุ้มค่าสูงสุด (15%)</option>
        </select>
      </div>

      {/* Cards Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((r) => (
          <div
            key={r.id}
            className="rounded-2xl bg-arena-card border border-arena-border overflow-hidden flex flex-col justify-between shadow-lg"
          >
            <div>
              <div className="relative h-44 bg-slate-900">
                <img
                  src={r.food_image_url || r.storefront_image_url}
                  alt={r.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold ${TIER_CONFIG[r.tier].badgeClass}`}>
                    {r.tier}
                  </span>
                  {r.status === 'draft' && (
                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/90 text-slate-950">
                      DRAFT รออนุมัติ
                    </span>
                  )}
                </div>
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-slate-950/85 border border-amber-400/40 text-xs font-bold text-amber-300 flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  <span>{r.scores.total_score !== null ? r.scores.total_score.toFixed(2) : 'รอคะแนน'}</span>
                </div>
              </div>

              <div className="p-4 space-y-2">
                <Link
                  to={`/restaurants/${r.id}`}
                  className="font-bold text-base text-white hover:text-rose-300 block"
                >
                  {r.name}
                </Link>
                <div className="text-xs text-slate-400 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <span className="line-clamp-1">{r.address}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 pt-2 text-center">
                  <div className="rounded-lg bg-arena-bg p-1.5">
                    <div className="text-[10px] text-slate-400">กะเพรา</div>
                    <div className="text-xs font-bold text-rose-300">{r.scores.krapao_score ?? '-'}</div>
                  </div>
                  <div className="rounded-lg bg-arena-bg p-1.5">
                    <div className="text-[10px] text-slate-400">หมูกรอบ</div>
                    <div className="text-xs font-bold text-amber-300">{r.scores.crispy_pork_score ?? '-'}</div>
                  </div>
                  <div className="rounded-lg bg-arena-bg p-1.5">
                    <div className="text-[10px] text-slate-400">ไข่ดาว</div>
                    <div className="text-xs font-bold text-emerald-300">{r.scores.fried_egg_score ?? '-'}</div>
                  </div>
                  <div className="rounded-lg bg-arena-bg p-1.5">
                    <div className="text-[10px] text-slate-400">คุ้มค่า</div>
                    <div className="text-xs font-bold text-sky-300">{r.scores.value_score ?? '-'}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 bg-arena-elevated/60 border-t border-arena-border flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">{r.price_range}</span>
              <div className="flex items-center gap-2">
                <Link
                  to={`/edit/${r.id}`}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                  title="แก้ไขร้าน"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(r.id, r.name)}
                  className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300"
                  title="ลบร้าน"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <Link
                  to={`/restaurants/${r.id}`}
                  className="px-2.5 py-1 rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/30 font-semibold hover:bg-rose-600/30"
                >
                  รายละเอียด
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
