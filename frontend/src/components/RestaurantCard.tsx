import React from 'react';
import { Calendar, Heart, MapPin, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Restaurant } from '../types';
import { getScoreTierLabel } from '../utils/scoring';

interface Props {
  restaurant: Restaurant;
  rank?: number;
}

export const RestaurantCard: React.FC<Props> = ({ restaurant, rank }) => {
  const tier = getScoreTierLabel(restaurant.total_score);

  return (
    <Link
      to={`/restaurant/${restaurant.id}`}
      className="group rounded-2xl bg-obsidian-900 border border-obsidian-border hover:border-amber-500/50 overflow-hidden shadow-lg transition flex flex-col justify-between"
    >
      <div>
        <div className="relative aspect-[16/10] bg-obsidian-950 overflow-hidden">
          {restaurant.cover_image_url ? (
            <img
              src={restaurant.cover_image_url}
              alt={restaurant.name}
              className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs text-stone-500">
              ไม่มีรูปภาพ
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950/90 via-transparent to-obsidian-950/30" />

          {/* Rank & Tier Badge */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            {rank !== undefined && (
              <span className="px-2.5 py-1 rounded-lg bg-obsidian-950/85 border border-obsidian-border text-xs font-extrabold text-amber-300">
                #{rank}
              </span>
            )}
            <span className={`px-2.5 py-1 rounded-lg text-[11px] ${tier.badgeClass}`}>
              {tier.grade} • {tier.title}
            </span>
            {restaurant.is_demo && (
              <span className="px-2 py-0.5 rounded bg-stone-800/90 text-[10px] font-semibold text-stone-300 border border-stone-600">
                DEMO
              </span>
            )}
          </div>

          {/* Total Score Medal */}
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-obsidian-950/90 border border-amber-400/40 text-xs font-extrabold text-amber-300 flex items-center gap-1">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span>{restaurant.total_score.toFixed(2)}</span>
          </div>

          {/* Price & Favorite */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs">
            <span className="px-2.5 py-0.5 rounded-full bg-obsidian-950/80 text-stone-200 font-medium">
              {restaurant.price_thb !== null ? `${restaurant.price_thb} บาท` : 'ไม่ระบุราคา'}
            </span>
            {restaurant.is_favorite && (
              <span className="p-1.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400">
                <Heart className="w-3.5 h-3.5 fill-rose-400" />
              </span>
            )}
          </div>
        </div>

        <div className="p-4 space-y-2">
          <h3 className="font-bold text-base text-stone-100 group-hover:text-amber-300 transition line-clamp-1">
            {restaurant.name}
          </h3>
          <div className="flex items-center gap-3 text-[11px] text-stone-400">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="truncate">{restaurant.area_zone || restaurant.address || '-'}</span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <Calendar className="w-3.5 h-3.5 text-stone-500" />
              <span>{restaurant.visited_date}</span>
            </span>
          </div>
          <p className="text-xs text-stone-400 line-clamp-2 leading-relaxed">{restaurant.notes}</p>
        </div>
      </div>

      <div className="px-4 py-2.5 bg-obsidian-850/70 border-t border-obsidian-border grid grid-cols-3 text-center text-[11px]">
        <div>
          <span className="text-stone-500 block">กะเพรา</span>
          <span className="font-bold text-orange-300">{restaurant.score_krapao.toFixed(1)}</span>
        </div>
        <div>
          <span className="text-stone-500 block">หมูกรอบ</span>
          <span className="font-bold text-amber-300">{restaurant.score_crispy_pork.toFixed(1)}</span>
        </div>
        <div>
          <span className="text-stone-500 block">ไข่ดาว</span>
          <span className="font-bold text-yellow-200">{restaurant.score_fried_egg.toFixed(1)}</span>
        </div>
      </div>
    </Link>
  );
};
