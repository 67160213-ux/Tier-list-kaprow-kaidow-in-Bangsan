import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, Flame, MapPin, Trophy } from 'lucide-react';
import { RestaurantCard } from '../components/RestaurantCard';
import { dataService } from '../lib/dataService';
import { Restaurant } from '../types';
import { sortRestaurantsByRank } from '../utils/scoring';

export const HomePage: React.FC = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    dataService.listRestaurants().then((res) => {
      setRestaurants(sortRestaurantsByRank(res.restaurants));
      setIsDemoMode(res.isDemoMode);
    });
  }, []);

  const topThree = restaurants.slice(0, 3);
  const latestVisit = [...restaurants].sort((a, b) =>
    b.visited_date.localeCompare(a.visited_date)
  )[0];
  const avgScore =
    restaurants.length > 0
      ? restaurants.reduce((sum, r) => sum + r.total_score, 0) / restaurants.length
      : 0;

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <section className="relative rounded-3xl overflow-hidden border border-obsidian-border bg-gradient-to-br from-obsidian-900 via-obsidian-850 to-obsidian-950 p-6 sm:p-12 shadow-2xl">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium">
            <Flame className="w-3.5 h-3.5" />
            <span>PERSONAL FOOD DIARY &amp; RANKING</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-stone-50 leading-tight">
            My Krapao Journey{' '}
            <span className="block text-xl sm:text-2xl font-sans font-semibold text-amber-400 mt-2">
              บันทึกการเดินทางตามหาข้าวกะเพราหมูกรอบไข่ดาวที่ใช่
            </span>
          </h1>

          <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
            ไดอารี่ส่วนตัวที่รวบรวมทุกร้านที่ไปชิมจริง พร้อมภาพอาหาร ราคา พิกัด GPS
            และการให้คะแนนละเอียด 7 มิติแบบ Weighted Average เพื่อจัดอันดับจานโปรดที่สุดในดวงใจ
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/ranking"
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold flex items-center gap-2 shadow-lg shadow-amber-500/20 transition"
            >
              <Trophy className="w-4 h-4" />
              <span>ดูอันดับทั้งหมด (My Ranking)</span>
            </Link>
            <Link
              to="/diary"
              className="px-5 py-3 rounded-xl bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-border text-stone-200 text-sm font-medium flex items-center gap-2 transition"
            >
              <BookOpen className="w-4 h-4 text-amber-400" />
              <span>อ่าน Food Diary</span>
            </Link>
            <Link
              to="/map"
              className="px-4 py-3 rounded-xl bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-border text-stone-200 text-sm font-medium flex items-center gap-2 transition"
            >
              <MapPin className="w-4 h-4 text-orange-400" />
              <span>เปิดแผนที่</span>
            </Link>
          </div>
        </div>
      </section>

      {isDemoMode && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-xs text-amber-200">
          ขณะนี้กำลังแสดง <strong>ข้อมูลตัวอย่าง (Demo Data)</strong> เนื่องจากยังไม่ได้เชื่อมต่อ Supabase
          — คุณสามารถทดลองใช้งานหรือเพิ่ม/แก้ไขข้อมูลใน Admin Dashboard (เก็บใน Local Storage) หรือเชื่อมต่อ Supabase เพื่อใช้งานถาวร
        </div>
      )}

      {/* Personal Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-4">
          <div className="text-xs text-stone-400">ร้านที่บันทึกแล้ว</div>
          <div className="text-3xl font-extrabold text-stone-50 mt-1">{restaurants.length} ร้าน</div>
        </div>
        <div className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-4">
          <div className="text-xs text-stone-400">คะแนนเฉลี่ยรวม</div>
          <div className="text-3xl font-extrabold text-amber-400 mt-1">{avgScore.toFixed(2)}</div>
        </div>
        <div className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-4">
          <div className="text-xs text-stone-400">อันดับ #1 ปัจจุบัน</div>
          <div className="text-sm font-bold text-stone-100 mt-1.5 line-clamp-1">
            {topThree[0]?.name || '-'}
          </div>
          <div className="text-xs text-amber-400 mt-0.5">
            {topThree[0] ? `${topThree[0].total_score.toFixed(2)} / 10` : '-'}
          </div>
        </div>
        <div className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-4">
          <div className="text-xs text-stone-400">ไปกินล่าสุด</div>
          <div className="text-sm font-bold text-stone-100 mt-1.5 line-clamp-1">
            {latestVisit?.name || '-'}
          </div>
          <div className="text-xs text-stone-400 mt-0.5">{latestVisit?.visited_date || '-'}</div>
        </div>
      </section>

      {/* Top 3 Podium */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-stone-100 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <span>Top 3 อันดับสูงสุดในตอนนี้</span>
          </h2>
          <Link
            to="/ranking"
            className="text-xs text-amber-400 hover:underline flex items-center gap-1"
          >
            <span>ดูทั้งหมด</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {topThree.map((r, i) => (
            <RestaurantCard key={r.id} restaurant={r} rank={i + 1} />
          ))}
        </div>
      </section>
    </div>
  );
};
