import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Heart, MapPin, Navigation } from 'lucide-react';
import { KrapaoMap } from '../components/KrapaoMap';
import { ScoreBreakdown } from '../components/ScoreBreakdown';
import { dataService } from '../lib/dataService';
import { Restaurant, RestaurantVisit } from '../types';
import { getScoreTierLabel } from '../utils/scoring';

export const DetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [visits, setVisits] = useState<RestaurantVisit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    dataService.getRestaurantById(id).then((res) => {
      setRestaurant(res.restaurant);
      setVisits(res.visits);
      setLoading(false);
    });
  }, [id]);

  if (loading) {
    return (
      <div className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-10 text-center text-sm text-stone-400">
        กำลังโหลดข้อมูล...
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-10 text-center text-sm text-stone-300">
        ไม่พบร้านอาหารนี้
      </div>
    );
  }

  const tier = getScoreTierLabel(restaurant.total_score);
  const gmapsUrl =
    restaurant.latitude !== null && restaurant.longitude !== null
      ? `https://www.google.com/maps/search/?api=1&query=${restaurant.latitude},${restaurant.longitude}`
      : '';

  return (
    <div className="space-y-6">
      <Link
        to="/ranking"
        className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>กลับไปหน้าอันดับ</span>
      </Link>

      {/* Hero Photo */}
      <div className="relative h-64 sm:h-96 rounded-3xl overflow-hidden border border-obsidian-border bg-obsidian-950">
        {restaurant.cover_image_url && (
          <img
            src={restaurant.cover_image_url}
            alt={restaurant.name}
            className="w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/30 to-transparent" />
        <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded-lg text-xs ${tier.badgeClass}`}>
                {tier.grade} • {tier.title}
              </span>
              {restaurant.is_favorite && (
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 fill-rose-400" /> ร้านโปรด
                </span>
              )}
              {restaurant.is_demo && (
                <span className="px-2.5 py-1 rounded-lg bg-stone-800 text-stone-300 text-xs">
                  DEMO DATA
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold text-white">{restaurant.name}</h1>
          </div>

          <div className="px-4 py-2 rounded-2xl bg-obsidian-950/90 border border-amber-500/40 text-right">
            <div className="text-[11px] text-stone-400">คะแนนรวม</div>
            <div className="text-2xl font-extrabold text-amber-400">
              {restaurant.total_score.toFixed(2)} <span className="text-xs text-stone-400">/ 10</span>
            </div>
          </div>
        </div>
      </div>

      {/* Details + 7-Axis Breakdown */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-obsidian-900 border border-obsidian-border p-6 space-y-5">
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-obsidian-950 border border-obsidian-border p-3">
              <div className="text-stone-400">ราคา</div>
              <div className="text-base font-bold text-amber-300 mt-0.5">
                {restaurant.price_thb !== null ? `${restaurant.price_thb} บาท` : 'ไม่ระบุ'}
              </div>
            </div>
            <div className="rounded-xl bg-obsidian-950 border border-obsidian-border p-3">
              <div className="text-stone-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> วันที่ไปกิน
              </div>
              <div className="text-base font-bold text-stone-100 mt-0.5">
                {restaurant.visited_date}
              </div>
            </div>
            <div className="rounded-xl bg-obsidian-950 border border-obsidian-border p-3">
              <div className="text-stone-400 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> โซนพื้นที่
              </div>
              <div className="text-sm font-bold text-stone-100 mt-0.5">
                {restaurant.area_zone || '-'}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-sm font-bold text-amber-300">บันทึกความประทับใจส่วนตัว</h2>
            <p className="text-sm text-stone-200 leading-relaxed whitespace-pre-wrap">
              {restaurant.notes || 'ไม่มีบันทึกเพิ่มเติม'}
            </p>
          </div>

          <div className="text-xs text-stone-400">
            <strong>ที่อยู่:</strong> {restaurant.address || '-'}
          </div>

          {gmapsUrl && (
            <a
              href={gmapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold"
            >
              <Navigation className="w-4 h-4" />
              <span>เปิดนำทางด้วย Google Maps ({restaurant.latitude}, {restaurant.longitude})</span>
            </a>
          )}

          {visits.length > 0 && (
            <div className="pt-4 border-t border-obsidian-border space-y-2">
              <h3 className="text-sm font-bold text-stone-200">ประวัติการไปซ้ำ ({visits.length} ครั้ง)</h3>
              {visits.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl bg-obsidian-950 border border-obsidian-border p-3 text-xs flex justify-between"
                >
                  <div>
                    <div className="font-semibold text-stone-200">{v.dish_ordered}</div>
                    <div className="text-stone-400">{v.notes}</div>
                  </div>
                  <div className="text-right text-stone-400">
                    <div>{v.visit_date}</div>
                    {v.price_thb && <div className="text-amber-300">{v.price_thb} ฿</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-6">
          <h2 className="text-base font-bold text-stone-100 mb-4">คะแนนประเมิน 7 หมวด</h2>
          <ScoreBreakdown scores={restaurant} totalScore={restaurant.total_score} />
        </div>
      </div>

      {restaurant.latitude !== null && restaurant.longitude !== null && (
        <div className="space-y-2">
          <h2 className="text-base font-bold text-stone-100">ตำแหน่ง GPS บนแผนที่</h2>
          <KrapaoMap restaurants={[restaurant]} zoom={16} heightClass="h-72" />
        </div>
      )}
    </div>
  );
};
