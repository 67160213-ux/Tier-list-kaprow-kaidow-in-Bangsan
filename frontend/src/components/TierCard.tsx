import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ExternalLink, GripVertical, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RANKED_TIERS, Restaurant, TierLevel } from '../types';

interface TierCardProps {
  restaurant: Restaurant;
  onQuickMove: (restaurantId: string, targetTier: TierLevel) => void;
  onRemoveFromBoard?: (restaurantId: string) => void;
}

export const TierCard: React.FC<TierCardProps> = ({
  restaurant,
  onQuickMove,
  onRemoveFromBoard,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: restaurant.id,
    data: { restaurant },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group relative w-36 sm:w-44 rounded-xl bg-arena-elevated border border-arena-border hover:border-rose-500/50 overflow-hidden shadow-md transition flex flex-col"
    >
      {/* Food / Store Image + Drag Handle */}
      <div
        {...attributes}
        {...listeners}
        className="relative h-24 sm:h-28 w-full cursor-grab active:cursor-grabbing overflow-hidden bg-slate-900 touch-none"
        title="ลากเพื่อย้าย Tier"
      >
        <img
          src={restaurant.food_image_url || restaurant.storefront_image_url}
          alt={restaurant.name}
          crossOrigin="anonymous"
          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />

        <div className="absolute top-1.5 left-1.5 p-1 rounded-md bg-slate-950/70 text-slate-300">
          <GripVertical className="w-3.5 h-3.5" />
        </div>

        {/* Average / Total Score Badge */}
        <div className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-slate-950/85 border border-amber-400/40 text-[11px] font-bold text-amber-300 flex items-center gap-1">
          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
          <span>
            {restaurant.scores.total_score !== null
              ? restaurant.scores.total_score.toFixed(2)
              : 'รอคะแนน'}
          </span>
        </div>

        {onRemoveFromBoard && restaurant.tier !== 'UNRANKED' && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRemoveFromBoard(restaurant.id);
            }}
            title="นำออกจากบอร์ด (ย้ายไปคลัง Unranked)"
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 absolute bottom-1.5 right-1.5 p-1 rounded-md bg-rose-600/90 text-white hover:bg-rose-500 transition"
          >
            <X className="w-3 h-3" />
          </button>
        )}

        <div className="absolute bottom-1.5 left-2 right-7 text-[11px] text-slate-300 truncate">
          {restaurant.price_range}
        </div>
      </div>

      {/* Info & Mobile Quick Tier Switcher */}
      <div className="p-2 flex-1 flex flex-col justify-between gap-1.5">
        <div className="flex items-start justify-between gap-1">
          <Link
            to={`/restaurants/${restaurant.id}`}
            className="text-xs font-semibold text-slate-100 hover:text-rose-300 line-clamp-2 leading-snug"
          >
            {restaurant.name}
          </Link>
          <Link
            to={`/restaurants/${restaurant.id}`}
            className="text-slate-400 hover:text-white shrink-0 mt-0.5"
            title="ดูรายละเอียดร้าน"
          >
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        {/* Mobile-friendly 1-tap tier buttons */}
        <div className="flex items-center justify-between gap-0.5 pt-1 border-t border-arena-border/60">
          {RANKED_TIERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onQuickMove(restaurant.id, t)}
              className={`flex-1 py-0.5 rounded text-[10px] font-bold transition ${
                restaurant.tier === t
                  ? 'bg-rose-500 text-white'
                  : 'bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-white'
              }`}
              title={`ย้ายไป ${t} Tier`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
