import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Database,
  Edit3,
  History,
  MapPin,
  Navigation,
  NotebookPen,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { BangsaenMap } from '../components/BangsaenMap';
import { ScoreBreakdown } from '../components/ScoreBreakdown';
import { Restaurant, TIER_CONFIG, TierRankingHistory } from '../types';

export const RestaurantDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [history, setHistory] = useState<TierRankingHistory[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiClient
      .getRestaurantById(id)
      .then((res) => {
        setRestaurant(res.restaurant);
        setHistory(res.history);
      })
      .catch((err) => setError((err as Error).message));
  }, [id]);

  if (error) {
    return (
      <div className="rounded-2xl bg-rose-950/40 border border-rose-500/40 p-6 text-sm text-rose-200">
        {error}
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="rounded-2xl bg-arena-card border border-arena-border p-10 text-center text-sm text-slate-400">
        กำลังโหลดรายละเอียดร้านอาหาร...
      </div>
    );
  }

  const gmapsUrl =
    restaurant.google_maps_url ||
    (restaurant.latitude && restaurant.longitude
      ? `https://www.google.com/maps/search/?api=1&query=${restaurant.latitude},${restaurant.longitude}`
      : '');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/restaurants"
          className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>กลับไปหน้ารวมร้าน</span>
        </Link>

        <Link
          to={`/edit/${restaurant.id}`}
          className="px-3.5 py-2 rounded-xl bg-arena-elevated hover:bg-slate-800 border border-arena-border text-xs font-semibold flex items-center gap-1.5"
        >
          <Edit3 className="w-3.5 h-3.5 text-amber-400" />
          <span>แก้ไขข้อมูล / คะแนน</span>
        </Link>
      </div>

      {/* Dual Photos Header */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="relative h-64 sm:h-80 rounded-2xl overflow-hidden border border-arena-border bg-slate-900">
          <img
            src={restaurant.food_image_url}
            alt={`อาหาร ${restaurant.name}`}
            className="w-full h-full object-cover"
          />
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/80 text-[11px] text-slate-200">
            รูปอาหาร: ข้าวกะเพราหมูกรอบไข่ดาว
          </span>
        </div>
        <div className="relative h-64 sm:h-80 rounded-2xl overflow-hidden border border-arena-border bg-slate-900">
          <img
            src={restaurant.storefront_image_url}
            alt={`หน้าร้าน ${restaurant.name}`}
            className="w-full h-full object-cover"
          />
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/80 text-[11px] text-slate-200">
            รูปบรรยากาศหน้าร้าน
          </span>
        </div>
      </div>

      {/* Main Details + Scoring */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-arena-card border border-arena-border p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className={`px-3 py-1 rounded-lg text-xs font-black ${TIER_CONFIG[restaurant.tier].badgeClass}`}>
                  {TIER_CONFIG[restaurant.tier].thaiTitle}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-lg bg-arena-elevated border border-arena-border text-slate-300">
                  รหัสร้าน: {restaurant.id}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">{restaurant.name}</h1>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">ช่วงราคา</div>
              <div className="text-xl font-extrabold text-emerald-300">{restaurant.price_range}</div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-300">
            <div className="rounded-xl bg-arena-bg p-3 border border-arena-border flex items-start gap-2">
              <MapPin className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-slate-400">ที่อยู่</div>
                <div className="font-medium text-white mt-0.5">{restaurant.address}</div>
              </div>
            </div>

            <div className="rounded-xl bg-arena-bg p-3 border border-arena-border flex items-start gap-2">
              <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-slate-400">เวลาเปิด-ปิด</div>
                <div className="font-medium text-white mt-0.5">
                  {restaurant.opening_hours || 'ไม่มีข้อมูลเวลาเปิด-ปิดที่ยืนยันแล้ว'}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-arena-bg p-3 border border-arena-border flex items-start gap-2">
              <Calendar className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-slate-400">วันที่เข้าร้านล่าสุด</div>
                <div className="font-medium text-white mt-0.5">{restaurant.visited_date || '-'}</div>
              </div>
            </div>

            <div className="rounded-xl bg-arena-bg p-3 border border-arena-border flex items-start gap-2">
              <Database className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-slate-400">แหล่งที่มาของข้อมูล</div>
                <div className="font-medium text-white mt-0.5">{restaurant.data_source}</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-arena-elevated/60 border border-arena-border p-4 space-y-1.5">
            <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <NotebookPen className="w-4 h-4" />
              <span>บันทึกส่วนตัวจากผู้รีวิว</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              {restaurant.personal_notes || 'ยังไม่มีบันทึกส่วนตัว'}
            </p>
          </div>

          {gmapsUrl && (
            <a
              href={gmapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold"
            >
              <Navigation className="w-4 h-4" />
              <span>เปิดนำทางใน Google Maps</span>
            </a>
          )}
        </div>

        {/* Score Breakdown Card */}
        <div className="rounded-2xl bg-arena-card border border-arena-border p-6 space-y-5">
          <h2 className="text-base font-extrabold text-white">ผลคะแนนรีวิว 4 แกนหลัก</h2>
          <ScoreBreakdown scores={restaurant.scores} />

          {/* Tier History */}
          <div className="pt-4 border-t border-arena-border space-y-2">
            <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-rose-400" />
              <span>ประวัติการปรับอันดับ Tier</span>
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">ยังไม่มีประวัติการเปลี่ยนระดับ Tier</p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="text-[11px] rounded-lg bg-arena-bg px-2.5 py-1.5 border border-arena-border flex items-center justify-between"
                  >
                    <span>
                      {h.previous_tier || 'ใหม่'} → <strong className="text-rose-300">{h.new_tier}</strong>
                    </span>
                    <span className="text-slate-500">
                      {new Date(h.created_at).toLocaleDateString('th-TH')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Embedded Map */}
      {restaurant.latitude !== null && restaurant.longitude !== null && (
        <div className="space-y-2">
          <h2 className="text-base font-bold text-white">พิกัดร้านบนแผนที่ OpenStreetMap</h2>
          <BangsaenMap
            restaurants={[restaurant]}
            center={[restaurant.latitude, restaurant.longitude]}
            zoom={16}
            heightClass="h-80"
          />
        </div>
      )}
    </div>
  );
};
