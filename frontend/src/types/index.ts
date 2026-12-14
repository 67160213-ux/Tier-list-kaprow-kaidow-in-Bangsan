export type TierLevel = 'S' | 'A' | 'B' | 'C' | 'D' | 'UNRANKED';

export type RestaurantStatus = 'draft' | 'published' | 'archived';

export interface RestaurantScore {
  krapao_score: number | null;
  crispy_pork_score: number | null;
  fried_egg_score: number | null;
  value_score: number | null;
  total_score: number | null;
  scored_by?: string | null;
  updated_at?: string;
}

export interface RestaurantImage {
  id: string;
  restaurant_id: string;
  image_type: 'storefront' | 'food' | 'menu';
  image_url: string;
  storage_path?: string | null;
  source_attribution?: string | null;
  is_primary: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  storefront_image_url: string;
  food_image_url: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  google_maps_url: string;
  price_min: number | null;
  price_max: number | null;
  price_range: string;
  opening_hours: string | null;
  scores: RestaurantScore;
  tier: TierLevel;
  rank_order: number;
  visited_date: string | null;
  personal_notes: string;
  data_source: string;
  is_verified_fact: boolean;
  status: RestaurantStatus;
  images?: RestaurantImage[];
  created_at: string;
  updated_at: string;
}

export interface TierRankingHistory {
  id: string;
  restaurant_id: string;
  restaurant_name?: string;
  previous_tier: TierLevel | null;
  new_tier: TierLevel;
  rank_order: number;
  change_source: 'board_ui' | 'nong-krok' | 'admin';
  reason: string;
  created_at: string;
}

export interface AgentLogEntry {
  id: string;
  session_id: string;
  agent_name: string;
  action_type: string;
  tool_name: string;
  input_payload: Record<string, unknown>;
  output_payload: Record<string, unknown>;
  status: 'success' | 'blocked' | 'error';
  message: string;
  created_at: string;
}

export interface AgentPendingAction {
  id: string;
  restaurant_id: string | null;
  session_id: string;
  action_type: 'CREATE_DRAFT' | 'PUBLISH' | 'UPDATE';
  proposed_payload: Record<string, unknown>;
  fact_vs_inferred: {
    verified_facts: string[];
    inferred_or_missing: string[];
  };
  data_source: string;
  status: 'pending' | 'approved' | 'rejected';
  review_note?: string | null;
  created_at: string;
  reviewed_at?: string | null;
}

export interface AgentToolTrace {
  tool: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
}

export interface AgentChatResponse {
  sessionId: string;
  agent: string;
  reply: string;
  provider: string;
  toolTraces: AgentToolTrace[];
  requiresClarification: boolean;
  pendingDraftId?: string;
}

export interface TierMeta {
  id: TierLevel;
  label: string;
  thaiTitle: string;
  subtitle: string;
  badgeClass: string;
  rowHeaderClass: string;
  borderClass: string;
  hex: string;
}

export const TIER_CONFIG: Record<TierLevel, TierMeta> = {
  S: {
    id: 'S',
    label: 'S',
    thaiTitle: 'สุดยอด (S Tier)',
    subtitle: 'หมูกรอบหนังฟูสะท้านบางแสน ผัดกะเพราหอมกระทะ ไข่ดาวกรอบเยิ้มไร้ที่ติ',
    badgeClass: 'bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow-lg shadow-rose-500/30',
    rowHeaderClass: 'bg-gradient-to-br from-rose-600 via-rose-500 to-orange-500 text-white',
    borderClass: 'border-rose-500/40',
    hex: '#FF2E54',
  },
  A: {
    id: 'A',
    label: 'A',
    thaiTitle: 'ยอดเยี่ยม (A Tier)',
    subtitle: 'อร่อยจัดจ้าน หมูกรอบดีงาม ต้องซ้ำประจำ',
    badgeClass: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-bold shadow-lg shadow-amber-500/25',
    rowHeaderClass: 'bg-gradient-to-br from-amber-500 to-yellow-500 text-slate-950',
    borderClass: 'border-amber-500/40',
    hex: '#FF8A00',
  },
  B: {
    id: 'B',
    label: 'B',
    thaiTitle: 'ดี (B Tier)',
    subtitle: 'มาตรฐานดี ฝากท้องได้อิ่มอร่อยคุ้มราคา',
    badgeClass: 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/20',
    rowHeaderClass: 'bg-gradient-to-br from-emerald-500 to-teal-400 text-slate-950',
    borderClass: 'border-emerald-500/40',
    hex: '#10B981',
  },
  C: {
    id: 'C',
    label: 'C',
    thaiTitle: 'ปานกลาง (C Tier)',
    subtitle: 'พอกินได้ บางจุดเด่นแต่ยังมีข้อสังเกต',
    badgeClass: 'bg-gradient-to-r from-sky-500 to-cyan-400 text-slate-950 font-bold',
    rowHeaderClass: 'bg-gradient-to-br from-sky-500 to-cyan-400 text-slate-950',
    borderClass: 'border-sky-500/40',
    hex: '#0EA5E9',
  },
  D: {
    id: 'D',
    label: 'D',
    thaiTitle: 'ควรปรับปรุง (D Tier)',
    subtitle: 'หมูเหนียว/ไม่กรอบ หรือรสชาติยังไม่ลงตัว',
    badgeClass: 'bg-gradient-to-r from-violet-600 to-slate-600 text-white',
    rowHeaderClass: 'bg-gradient-to-br from-violet-600 to-slate-600 text-white',
    borderClass: 'border-violet-500/40',
    hex: '#8B5CF6',
  },
  UNRANKED: {
    id: 'UNRANKED',
    label: '—',
    thaiTitle: 'รอจัดเข้าบอร์ด (Unranked Pool)',
    subtitle: 'ร้านในคลังที่ยังไม่ได้วางบนบอร์ดจัดอันดับ',
    badgeClass: 'bg-slate-700 text-slate-200',
    rowHeaderClass: 'bg-slate-800 text-slate-200',
    borderClass: 'border-slate-700',
    hex: '#64748B',
  },
};

export const RANKED_TIERS: TierLevel[] = ['S', 'A', 'B', 'C', 'D'];

export const BURAPHA_UNIV_COORDS = {
  lat: 13.2815,
  lng: 100.9242,
  name: 'มหาวิทยาลัยบูรพา (Burapha University)',
};
