import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bot,
  Flame,
  ListOrdered,
  MapPin,
  PlusCircle,
  Star,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { Restaurant, TIER_CONFIG } from '../types';

export const HomePage: React.FC = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  useEffect(() => {
    apiClient.getRestaurants(false).then((res) => {
      setRestaurants(res.restaurants);
      setLastUpdated(res.lastUpdated);
    });
  }, []);

  const sTier = restaurants.filter((r) => r.tier === 'S');
  const topCrispyPork = [...restaurants]
    .filter((r) => r.scores.crispy_pork_score !== null)
    .sort((a, b) => (b.scores.crispy_pork_score || 0) - (a.scores.crispy_pork_score || 0))[0];

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden border border-arena-border bg-gradient-to-br from-arena-card via-arena-elevated to-slate-950 p-6 sm:p-10 shadow-2xl">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold">
            <Flame className="w-3.5 h-3.5" />
            <span>BANGSAEN × BURAPHA UNIVERSITY FOOD RANKING</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
            บอร์ดจัดอันดับ{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 via-orange-400 to-amber-300">
              ข้าวกะเพราหมูกรอบไข่ดาว
            </span>{' '}
            แห่งบางแสน
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            รวบรวมร้านเด็ดโซนหาดบางแสน หาดวอนนภา ซอยสดใส หลัง ม.บูรพา และตลาดหนองมน
            ให้คะแนนแยกหมวดอย่างยุติธรรม (กะเพรา 30% • หมูกรอบ 30% • ไข่ดาว 25% • ความคุ้มค่า 15%)
            พร้อมผู้ช่วย AI <strong className="text-emerald-300">&ldquo;น้องกรอก&rdquo;</strong> ช่วยค้นหาและเตรียมข้อมูลร้านใหม่ด้วยภาษาธรรมชาติ
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/board"
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-500 hover:to-orange-400 text-white text-sm font-bold flex items-center gap-2 shadow-lg shadow-rose-600/30 transition"
            >
              <ListOrdered className="w-4 h-4" />
              <span>เปิดบอร์ด Tier List</span>
            </Link>

            <Link
              to="/assistant"
              className="px-5 py-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-sm font-bold flex items-center gap-2 transition"
            >
              <Bot className="w-4 h-4" />
              <span>สั่งงาน &ldquo;น้องกรอก&rdquo; AI</span>
            </Link>

            <Link
              to="/map"
              className="px-4 py-3 rounded-xl bg-arena-card hover:bg-slate-800 border border-arena-border text-slate-200 text-sm font-medium flex items-center gap-2 transition"
            >
              <MapPin className="w-4 h-4 text-amber-400" />
              <span>แผนที่ร้านรอบ ม.บูรพา</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-arena-card border border-arena-border p-4">
          <div className="text-xs text-slate-400">ร้านที่เผยแพร่บนบอร์ด</div>
          <div className="text-3xl font-black text-white mt-1">{restaurants.length} ร้าน</div>
          <div className="text-[11px] text-slate-500 mt-1">
            อัปเดต {lastUpdated ? new Date(lastUpdated).toLocaleDateString('th-TH') : '-'}
          </div>
        </div>

        <div className="rounded-2xl bg-arena-card border border-rose-500/30 p-4">
          <div className="text-xs text-rose-300">ระดับ S Tier (สุดยอด)</div>
          <div className="text-3xl font-black text-rose-400 mt-1">{sTier.length} ร้าน</div>
          <div className="text-[11px] text-slate-400 mt-1">คัดเฉพาะร้านที่ครบเครื่องระดับตำนาน</div>
        </div>

        <div className="rounded-2xl bg-arena-card border border-amber-500/30 p-4">
          <div className="text-xs text-amber-300">แชมป์คะแนนหมูกรอบ</div>
          <div className="text-sm font-bold text-white mt-1.5 line-clamp-1">
            {topCrispyPork ? topCrispyPork.name : '-'}
          </div>
          <div className="text-xs text-amber-400 font-semibold mt-1">
            {topCrispyPork ? `${topCrispyPork.scores.crispy_pork_score?.toFixed(1)} / 10 คะแนน` : '-'}
          </div>
        </div>

        <div className="rounded-2xl bg-arena-card border border-emerald-500/30 p-4 flex flex-col justify-between">
          <div className="text-xs text-emerald-300">เจอร้านเด็ดร้านใหม่?</div>
          <Link
            to="/add"
            className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-white hover:text-emerald-300"
          >
            <PlusCircle className="w-4 h-4 text-emerald-400" />
            <span>เพิ่มร้านเข้าสู่ระบบ</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* S-Tier Hall of Fame */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-rose-400" />
            <span>ทำเนียบร้านระดับ S Tier & ร้านคะแนนสูงสุด</span>
          </h2>
          <Link to="/restaurants" className="text-xs text-rose-300 hover:underline flex items-center gap-1">
            <span>ดูร้านทั้งหมด</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...restaurants]
            .sort((a, b) => (b.scores.total_score || 0) - (a.scores.total_score || 0))
            .slice(0, 3)
            .map((r) => (
              <Link
                key={r.id}
                to={`/restaurants/${r.id}`}
                className="group rounded-2xl bg-arena-card border border-arena-border hover:border-rose-500/50 overflow-hidden shadow-lg transition flex flex-col"
              >
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={r.food_image_url}
                    alt={r.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute top-3 left-3">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${TIER_CONFIG[r.tier].badgeClass}`}>
                      {r.tier} TIER
                    </span>
                  </div>
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-slate-950/85 border border-amber-400/40 text-xs font-bold text-amber-300 flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    <span>{r.scores.total_score?.toFixed(2) ?? '-'}</span>
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <h3 className="font-bold text-base text-white group-hover:text-rose-300 transition">
                      {r.name}
                    </h3>
                    <p className="text-xs text-slate-400 line-clamp-2 mt-1">{r.personal_notes}</p>
                  </div>
                  <div className="pt-2 border-t border-arena-border/60 flex items-center justify-between text-xs text-slate-300">
                    <span>{r.price_range}</span>
                    <span className="text-rose-300 font-semibold">ดูรีวิวคะแนนเต็ม →</span>
                  </div>
                </div>
              </Link>
            ))}
        </div>
      </section>
    </div>
  );
};
