import React, { useEffect, useState } from 'react';
import { BookOpen, Calendar, MapPin, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { dataService } from '../lib/dataService';
import { Restaurant } from '../types';

export const DiaryPage: React.FC = () => {
  const [entries, setEntries] = useState<Restaurant[]>([]);

  useEffect(() => {
    dataService.listRestaurants().then((res) => {
      const sorted = [...res.restaurants].sort((a, b) =>
        b.visited_date.localeCompare(a.visited_date)
      );
      setEntries(sorted);
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-50 flex items-center gap-2.5">
          <BookOpen className="w-6 h-6 text-amber-400" />
          <span>Food Diary — บันทึกการกินเรียงตามวัน</span>
        </h1>
        <p className="text-xs sm:text-sm text-stone-400 mt-1">
          เรื่องราวและความประทับใจของข้าวกะเพราหมูกรอบไข่ดาวแต่ละจาน
        </p>
      </div>

      <div className="relative border-l-2 border-obsidian-border pl-6 space-y-6 ml-3">
        {entries.map((item) => (
          <article
            key={item.id}
            className="relative rounded-2xl bg-obsidian-900 border border-obsidian-border overflow-hidden shadow-lg"
          >
            <span className="absolute -left-[33px] top-6 w-4 h-4 rounded-full bg-amber-500 border-4 border-obsidian-950" />
            <div className="grid sm:grid-cols-5">
              <Link to={`/restaurant/${item.id}`} className="sm:col-span-2 block bg-obsidian-950">
                {item.cover_image_url ? (
                  <img
                    src={item.cover_image_url}
                    alt={item.name}
                    className="w-full h-48 sm:h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-48 flex items-center justify-center text-xs text-stone-500">
                    ไม่มีรูปภาพ
                  </div>
                )}
              </Link>
              <div className="sm:col-span-3 p-5 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                      <Calendar className="w-3.5 h-3.5" />
                      {item.visited_date}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-bold flex items-center gap-1">
                      <Star className="w-3 h-3 fill-amber-400" />
                      {item.total_score.toFixed(2)} / 10
                    </span>
                  </div>

                  <Link
                    to={`/restaurant/${item.id}`}
                    className="text-lg font-bold text-stone-100 hover:text-amber-300 block"
                  >
                    {item.name}
                  </Link>

                  <div className="text-xs text-stone-400 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-orange-400" />
                    <span>{item.area_zone || item.address}</span>
                    {item.price_thb !== null && <span>• {item.price_thb} บาท</span>}
                  </div>

                  <p className="text-sm text-stone-300 leading-relaxed">{item.notes}</p>
                </div>

                <div>
                  <Link
                    to={`/restaurant/${item.id}`}
                    className="text-xs font-semibold text-amber-400 hover:underline"
                  >
                    ดูผลคะแนน 7 หมวด &amp; พิกัด →
                  </Link>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
