import React, { useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import {
  Check,
  Clock,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
} from 'lucide-react';
import { RANKED_TIERS, Restaurant, TIER_CONFIG, TierLevel } from '../types';
import {
  encodeBoardShareUrl,
  exportBoardAsPng,
  exportRestaurantsToCsv,
} from '../utils/exportUtils';
import { TierCard } from './TierCard';

interface DroppableTierRowProps {
  tier: TierLevel;
  items: Restaurant[];
  onQuickMove: (id: string, target: TierLevel) => void;
  onRemoveFromBoard?: (id: string) => void;
}

const DroppableTierRow: React.FC<DroppableTierRowProps> = ({
  tier,
  items,
  onQuickMove,
  onRemoveFromBoard,
}) => {
  const { setNodeRef, isOver } = useDroppable({ id: `tier-${tier}` });
  const meta = TIER_CONFIG[tier];

  return (
    <div
      className={`flex flex-col sm:flex-row rounded-2xl border ${
        isOver ? 'border-rose-400 ring-2 ring-rose-500/30' : meta.borderClass
      } bg-arena-card/90 overflow-hidden transition`}
    >
      {/* Tier Badge Column */}
      <div
        className={`sm:w-32 md:w-36 shrink-0 p-3 sm:p-4 flex sm:flex-col items-center justify-between sm:justify-center text-center ${meta.rowHeaderClass}`}
      >
        <span className="text-3xl sm:text-5xl font-black tracking-tighter leading-none">
          {meta.label}
        </span>
        <div className="text-right sm:text-center sm:mt-1.5">
          <div className="text-xs font-extrabold">{meta.thaiTitle}</div>
          <div className="text-[10px] opacity-85 hidden sm:block line-clamp-2 mt-0.5">
            {meta.subtitle}
          </div>
        </div>
      </div>

      {/* Sortable Cards Zone */}
      <div
        ref={setNodeRef}
        className="flex-1 min-h-[148px] p-3 flex flex-wrap items-start gap-3"
      >
        <SortableContext
          items={items.map((i) => i.id)}
          strategy={horizontalListSortingStrategy}
        >
          {items.length === 0 ? (
            <div className="w-full h-28 rounded-xl border border-dashed border-slate-700/80 flex items-center justify-center text-xs text-slate-500">
              ลากการ์ดร้านอาหารมาวางที่ระดับ {meta.label} Tier หรือกดปุ่ม {meta.label} บนการ์ด
            </div>
          ) : (
            items.map((restaurant) => (
              <TierCard
                key={restaurant.id}
                restaurant={restaurant}
                onQuickMove={onQuickMove}
                onRemoveFromBoard={onRemoveFromBoard}
              />
            ))
          )}
        </SortableContext>
      </div>
    </div>
  );
};

interface TierBoardProps {
  initialRestaurants: Restaurant[];
  lastUpdated: string;
  onSaveRankings: (
    rankings: Array<{ restaurant_id: string; tier: TierLevel; rank_order: number }>
  ) => Promise<{ updatedAt: string }>;
}

export const TierBoard: React.FC<TierBoardProps> = ({
  initialRestaurants,
  lastUpdated,
  onSaveRankings,
}) => {
  const [items, setItems] = useState<Restaurant[]>(initialRestaurants);
  const [historyStack, setHistoryStack] = useState<Restaurant[][]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedTimestamp, setSavedTimestamp] = useState(lastUpdated);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const boardCaptureRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setItems(initialRestaurants);
    setSavedTimestamp(lastUpdated);
  }, [initialRestaurants, lastUpdated]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const grouped = useMemo(() => {
    const map: Record<TierLevel, Restaurant[]> = {
      S: [],
      A: [],
      B: [],
      C: [],
      D: [],
      UNRANKED: [],
    };
    const sorted = [...items].sort((a, b) => a.rank_order - b.rank_order);
    for (const r of sorted) {
      map[r.tier || 'UNRANKED'].push(r);
    }
    return map;
  }, [items]);

  const pushSnapshot = () => {
    setHistoryStack((prev) => [...prev.slice(-19), items.map((x) => ({ ...x }))]);
  };

  const handleUndo = () => {
    if (historyStack.length === 0) return;
    const previous = historyStack[historyStack.length - 1];
    setHistoryStack((prev) => prev.slice(0, -1));
    setItems(previous);
    setStatusBanner('ย้อนกลับการเปลี่ยนแปลงล่าสุดแล้ว (กด "บันทึกอันดับ" เพื่อเซฟลงฐานข้อมูล)');
  };

  const handleQuickMove = (restaurantId: string, targetTier: TierLevel) => {
    pushSnapshot();
    setItems((prev) => {
      const targetCount = prev.filter((r) => r.tier === targetTier).length;
      return prev.map((r) =>
        r.id === restaurantId ? { ...r, tier: targetTier, rank_order: targetCount } : r
      );
    });
  };

  const handleAutoRankByScore = () => {
    pushSnapshot();
    setItems((prev) =>
      prev.map((r, idx) => {
        const s = r.scores.total_score;
        if (s === null || s === undefined) return r;
        let tier: TierLevel = 'D';
        if (s >= 9.0) tier = 'S';
        else if (s >= 8.3) tier = 'A';
        else if (s >= 7.5) tier = 'B';
        else if (s >= 6.5) tier = 'C';
        return { ...r, tier, rank_order: idx };
      })
    );
    setStatusBanner('จัดเรียง Tier ตามคะแนนรวมเบื้องต้นแล้ว สามารถลากปรับแต่งต่อหรือกดบันทึกได้');
  };

  const findTierOfId = (id: string): TierLevel | null => {
    if (id.startsWith('tier-')) {
      return id.replace('tier-', '') as TierLevel;
    }
    const found = items.find((r) => r.id === id);
    return found ? found.tier : null;
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
    pushSnapshot();
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;
    const activeRestId = String(active.id);
    const overId = String(over.id);

    const activeTier = findTierOfId(activeRestId);
    const overTier = findTierOfId(overId);

    if (!activeTier || !overTier || activeTier === overTier) return;

    setItems((prev) =>
      prev.map((item) =>
        item.id === activeRestId
          ? { ...item, tier: overTier, rank_order: prev.filter((x) => x.tier === overTier).length }
          : item
      )
    );
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const activeRestId = String(active.id);
    const overId = String(over.id);
    if (activeRestId === overId) return;

    const activeTier = findTierOfId(activeRestId);
    const overTier = findTierOfId(overId);
    if (!activeTier || !overTier) return;

    if (activeTier === overTier && !overId.startsWith('tier-')) {
      const tierItems = grouped[activeTier];
      const oldIndex = tierItems.findIndex((i) => i.id === activeRestId);
      const newIndex = tierItems.findIndex((i) => i.id === overId);
      if (oldIndex !== -1 && newIndex !== -1) {
        const reordered = arrayMove(tierItems, oldIndex, newIndex);
        setItems((prev) =>
          prev.map((item) => {
            if (item.tier !== activeTier) return item;
            const idx = reordered.findIndex((x) => x.id === item.id);
            return { ...item, rank_order: idx };
          })
        );
      }
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: Array<{ restaurant_id: string; tier: TierLevel; rank_order: number }> = [];
      (['S', 'A', 'B', 'C', 'D', 'UNRANKED'] as TierLevel[]).forEach((t) => {
        grouped[t].forEach((r, idx) => {
          payload.push({ restaurant_id: r.id, tier: t, rank_order: idx });
        });
      });
      const res = await onSaveRankings(payload);
      setSavedTimestamp(res.updatedAt);
      setStatusBanner('บันทึกอันดับลงฐานข้อมูลสำเร็จ!');
      setTimeout(() => setStatusBanner(null), 3500);
    } catch (err) {
      setStatusBanner(`เกิดข้อผิดพลาดในการบันทึก: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleShareUrl = async () => {
    const shareUrl = encodeBoardShareUrl(items);
    await navigator.clipboard.writeText(shareUrl);
    setStatusBanner('คัดลอกลิงก์แชร์บอร์ดจัดอันดับไปยัง Clipboard แล้ว!');
    setTimeout(() => setStatusBanner(null), 3500);
  };

  const activeRestaurant = activeId ? items.find((r) => r.id === activeId) : null;

  return (
    <div className="space-y-5">
      {/* Control Toolbar */}
      <div className="rounded-2xl bg-arena-card border border-arena-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Clock className="w-4 h-4 text-rose-400" />
          <span>อัปเดตอันดับล่าสุด:</span>
          <span className="text-slate-200 font-medium">
            {new Date(savedTimestamp).toLocaleString('th-TH')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoRankByScore}
            className="px-3 py-2 rounded-xl bg-arena-elevated hover:bg-slate-800 border border-arena-border text-xs font-medium flex items-center gap-1.5 text-amber-300 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>เรียงตามคะแนนรวม</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={historyStack.length === 0}
            className="px-3 py-2 rounded-xl bg-arena-elevated hover:bg-slate-800 disabled:opacity-40 border border-arena-border text-xs font-medium flex items-center gap-1.5 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ย้อนกลับ ({historyStack.length})</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-500 hover:to-orange-400 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-rose-600/25 transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'กำลังบันทึก...' : 'บันทึกอันดับ'}</span>
          </button>

          <button
            type="button"
            onClick={() => boardCaptureRef.current && exportBoardAsPng(boardCaptureRef.current)}
            className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PNG</span>
          </button>

          <button
            type="button"
            onClick={() => exportRestaurantsToCsv(items)}
            className="px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleShareUrl}
            className="px-3 py-2 rounded-xl bg-arena-elevated hover:bg-slate-800 border border-arena-border text-xs font-medium flex items-center gap-1.5 transition"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>แชร์ URL</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{statusBanner}</span>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        {/* Capturable Tier Board Area for PNG Export */}
        <div
          ref={boardCaptureRef}
          className="rounded-3xl bg-arena-bg p-3 sm:p-5 border border-arena-border space-y-3"
        >
          <div className="flex items-center justify-between px-1 pb-2 border-b border-arena-border/70">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                BANGSAEN KRAPAO TIER LIST — บอร์ดข้าวกะเพราหมูกรอบไข่ดาวบางแสน
              </h2>
              <p className="text-[11px] text-slate-400">
                เกณฑ์คะแนน: กะเพรา 30% • หมูกรอบ 30% • ไข่ดาว 25% • ความคุ้มค่า 15%
              </p>
            </div>
            <span className="text-[11px] text-slate-400">
              อัปเดต: {new Date(savedTimestamp).toLocaleDateString('th-TH')}
            </span>
          </div>

          {RANKED_TIERS.map((tier) => (
            <DroppableTierRow
              key={tier}
              tier={tier}
              items={grouped[tier]}
              onQuickMove={handleQuickMove}
              onRemoveFromBoard={(id) => handleQuickMove(id, 'UNRANKED')}
            />
          ))}
        </div>

        {/* Unranked Pool (Add/Remove restaurants to/from board) */}
        <div className="rounded-2xl bg-arena-card border border-arena-border p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Plus className="w-4 h-4 text-rose-400" />
                <span>คลังร้านรอจัดเข้าบอร์ด (Unranked Pool: {grouped.UNRANKED.length} ร้าน)</span>
              </h3>
              <p className="text-xs text-slate-400">
                ลากร้านจากคลังนี้ขึ้นไปวางบน S–D Tier หรือกดปุ่ม S/A/B/C/D บนการ์ดเพื่อเพิ่มเข้าบอร์ด
              </p>
            </div>
          </div>
          <DroppableTierRow
            tier="UNRANKED"
            items={grouped.UNRANKED}
            onQuickMove={handleQuickMove}
          />
        </div>

        <DragOverlay>
          {activeRestaurant ? (
            <div className="scale-105 rotate-2 shadow-2xl">
              <TierCard restaurant={activeRestaurant} onQuickMove={() => {}} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
};
