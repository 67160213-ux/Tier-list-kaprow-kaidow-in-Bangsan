import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, PlusCircle } from 'lucide-react';
import { apiClient } from '../api/client';
import { TierBoard } from '../components/TierBoard';
import { Restaurant } from '../types';

export const TierBoardPage: React.FC = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>(new Date().toISOString());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.getRestaurants(false).then((res) => {
      setRestaurants(res.restaurants);
      setLastUpdated(res.lastUpdated);
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Tier List Board — จัดอันดับข้าวกะเพราหมูกรอบไข่ดาวบางแสน
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            ลากวาง (Drag & Drop) บน Desktop หรือกดปุ่ม S/A/B/C/D บนมือถือ • ย้อนกลับได้ • บันทึกลง Database • Export PNG & CSV
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/add"
            className="px-3.5 py-2 rounded-xl bg-arena-elevated hover:bg-slate-800 border border-arena-border text-xs font-semibold flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4 text-rose-400" />
            <span>เพิ่มร้านเอง</span>
          </Link>
          <Link
            to="/assistant"
            className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5"
          >
            <Bot className="w-4 h-4" />
            <span>ให้น้องกรอกช่วยเพิ่ม</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-arena-card border border-arena-border p-12 text-center text-sm text-slate-400">
          กำลังโหลดข้อมูลบอร์ดจัดอันดับ...
        </div>
      ) : (
        <TierBoard
          initialRestaurants={restaurants}
          lastUpdated={lastUpdated}
          onSaveRankings={(rankings) => apiClient.saveTierBoard(rankings)}
        />
      )}
    </div>
  );
};
