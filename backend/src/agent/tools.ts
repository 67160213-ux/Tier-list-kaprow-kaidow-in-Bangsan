import { env } from '../config/env.js';
import { DatabaseRepository, RestaurantRecord, TierLevel } from '../db/repository.js';
import { findDuplicateRestaurants, haversineMeters } from '../utils/duplicateCheck.js';
import { calculateTotalScore, suggestTierFromTotalScore } from '../utils/scoring.js';

export const BURAPHA = { lat: 13.2815, lng: 100.9242 };
const TIERS: TierLevel[] = ['S', 'A', 'B', 'C', 'D', 'UNRANKED'];
const FORBIDDEN_SCORE_KEYS = [
  'scores',
  'krapao_score',
  'crispy_pork_score',
  'fried_egg_score',
  'value_score',
  'total_score',
];

export type ToolArgs = Record<string, unknown>;
export type ToolResult = Record<string, unknown>;

export interface ToolContext {
  repo: DatabaseRepository;
  sessionId: string;
  actor: 'nong-krok' | 'openbot' | 'admin';
}

function summarize(r: RestaurantRecord) {
  return {
    id: r.id,
    name: r.name,
    address: r.address,
    price_range: r.price_range,
    tier: r.tier,
    status: r.status,
    total_score: r.scores.total_score,
    latitude: r.latitude,
    longitude: r.longitude,
    data_source: r.data_source,
  };
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const numOrNull = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) ? v : v === null ? null : undefined;

/** Bangsaen bounding box for OSM Nominatim (viewbox lon1,lat1,lon2,lat2) */
async function searchOpenStreetMap(query: string, limit: number) {
  if (!env.ENABLE_OSM_SEARCH) return [];
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('viewbox', '100.90,13.31,100.96,13.25');
  url.searchParams.set('bounded', '1');
  url.searchParams.set('accept-language', 'th');
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'BangsaenKrapaoTierList/1.0 (nong-krok agent)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<Record<string, string>>;
    return rows.map((r) => ({
      name: r.name || r.display_name.split(',')[0],
      address: r.display_name,
      latitude: Number(r.lat),
      longitude: Number(r.lon),
      source: `OpenStreetMap Nominatim (osm_id ${r.osm_type}/${r.osm_id})`,
      verification: 'external_unverified' as const,
    }));
  } catch {
    return [];
  }
}

export async function executeTool(
  name: string,
  args: ToolArgs,
  ctx: ToolContext
): Promise<ToolResult> {
  let result: ToolResult;
  let status: 'success' | 'blocked' | 'error' = 'success';
  try {
    result = await runTool(name, args, ctx);
    if (result.ok === false) status = result.blocked ? 'blocked' : 'error';
  } catch (err) {
    status = 'error';
    result = { ok: false, error: (err as Error).message };
  }
  // Audit log every tool call
  await ctx.repo.logAgentAction({
    session_id: ctx.sessionId,
    agent_name: 'nong-krok',
    action_type: 'TOOL_CALL',
    tool_name: name,
    input_payload: args,
    output_payload: result,
    status,
    message: String(result.error || result.note || `${name} สำเร็จ`),
  });
  return result;
}

async function runTool(name: string, args: ToolArgs, ctx: ToolContext): Promise<ToolResult> {
  const { repo } = ctx;
  switch (name) {
    case 'search_restaurants': {
      const query = str(args.query);
      if (!query) return { ok: false, error: 'ต้องระบุ query' };
      const limit = Math.min(20, Math.max(1, Number(args.limit) || 5));
      const all = await repo.listRestaurants({ includeDrafts: true });
      const words = query
        .replace(/น้องกรอก|ช่วย|หา|ร้าน|ใน|บางแสน|\d+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2);
      const internal = all
        .filter((r) =>
          words.length === 0
            ? true
            : words.some((w) => r.name.includes(w) || r.address.includes(w))
        )
        .slice(0, limit)
        .map(summarize);
      const external =
        args.include_external === false ? [] : await searchOpenStreetMap(query, limit);
      return {
        ok: true,
        internal,
        external,
        note:
          external.length > 0
            ? 'ผลภายนอกจาก OpenStreetMap ยังไม่ได้รับการยืนยัน ราคา/เวลาเปิด-ปิด ไม่มีข้อมูล'
            : env.ENABLE_OSM_SEARCH
            ? 'ไม่พบผลจาก OpenStreetMap'
            : 'ปิดการค้นหาภายนอก (ENABLE_OSM_SEARCH=false) แสดงเฉพาะข้อมูลในระบบ',
      };
    }

    case 'get_restaurant_details': {
      const r = await repo.getRestaurantById(str(args.restaurant_id));
      return r ? { ok: true, restaurant: r } : { ok: false, error: 'ไม่พบร้านอาหาร' };
    }

    case 'check_duplicate_restaurant': {
      const nm = str(args.name);
      if (nm.length < 2) return { ok: false, error: 'ชื่อร้านสั้นเกินไป' };
      const all = await repo.listRestaurants({ includeDrafts: true });
      const dup = findDuplicateRestaurants(
        { name: nm, latitude: numOrNull(args.latitude), longitude: numOrNull(args.longitude) },
        all
      );
      return { ok: true, is_duplicate: dup.isDuplicate, matches: dup.matches };
    }

    case 'create_restaurant_draft': {
      if (FORBIDDEN_SCORE_KEYS.some((k) => k in args)) {
        return {
          ok: false,
          blocked: true,
          error: 'ปฏิเสธ: Agent ไม่มีสิทธิ์กำหนดคะแนนร้าน คะแนนต้องมาจากเจ้าของเว็บไซต์เท่านั้น',
        };
      }
      const nm = str(args.name);
      const source = str(args.data_source);
      if (nm.length < 2) return { ok: false, error: 'ต้องระบุชื่อร้าน' };
      if (source.length < 2) return { ok: false, error: 'ต้องระบุแหล่งที่มาของข้อมูล' };

      const all = await repo.listRestaurants({ includeDrafts: true });
      const lat = numOrNull(args.latitude) ?? null;
      const lng = numOrNull(args.longitude) ?? null;
      const dup = findDuplicateRestaurants({ name: nm, latitude: lat, longitude: lng }, all);
      if (dup.isDuplicate) {
        return { ok: false, blocked: true, error: 'พบร้านซ้ำ ไม่สร้าง Draft', matches: dup.matches };
      }

      const verified = Array.isArray(args.verified_facts) ? args.verified_facts.map(String) : [];
      const inferred = Array.isArray(args.inferred_or_missing)
        ? args.inferred_or_missing.map(String)
        : [];
      const priceRange = str(args.price_range) || 'ไม่มีข้อมูลราคา';
      const address = str(args.address) || 'ไม่มีข้อมูลที่อยู่ (รอเจ้าของตรวจสอบ)';

      const created = await repo.createRestaurant({
        name: nm,
        address,
        price_range: priceRange,
        price_min: (numOrNull(args.price_min) as number | null) ?? null,
        price_max: (numOrNull(args.price_max) as number | null) ?? null,
        latitude: lat,
        longitude: lng,
        opening_hours: str(args.opening_hours) || null,
        google_maps_url: str(args.google_maps_url),
        data_source: source,
        is_verified_fact: inferred.length === 0,
        status: 'draft',
        tier: 'UNRANKED',
        personal_notes: '',
      });
      const pending = await repo.createPendingAction({
        restaurant_id: created.id,
        session_id: ctx.sessionId,
        action_type: 'CREATE_DRAFT',
        proposed_payload: summarize(created),
        fact_vs_inferred: { verified_facts: verified, inferred_or_missing: inferred },
        data_source: source,
      });
      return {
        ok: true,
        restaurant_id: created.id,
        pending_action_id: pending.id,
        status: 'draft',
      };
    }

    case 'update_restaurant': {
      const id = str(args.restaurant_id);
      const changes = (args.changes || {}) as Record<string, unknown>;
      if (!str(args.user_instruction)) {
        return { ok: false, blocked: true, error: 'ต้องมีคำสั่งชัดเจนจากผู้ใช้ (user_instruction)' };
      }
      if (FORBIDDEN_SCORE_KEYS.some((k) => k in changes) || 'status' in changes || 'tier' in changes) {
        return {
          ok: false,
          blocked: true,
          error: 'ปฏิเสธ: update_restaurant ไม่อนุญาตให้แก้คะแนน สถานะ หรือ Tier',
        };
      }
      const allowed = [
        'price_range',
        'price_min',
        'price_max',
        'address',
        'opening_hours',
        'latitude',
        'longitude',
        'google_maps_url',
        'personal_notes',
      ];
      const patch: Record<string, unknown> = {};
      for (const k of allowed) if (k in changes) patch[k] = changes[k];
      if (Object.keys(patch).length === 0) return { ok: false, error: 'ไม่มีฟิลด์ที่แก้ไขได้' };
      const existing = await repo.getRestaurantById(id);
      if (!existing) return { ok: false, error: 'ไม่พบร้านอาหาร' };
      const updated = await repo.updateRestaurant(id, patch, 'nong-krok');
      return { ok: true, restaurant: summarize(updated), changed_fields: Object.keys(patch) };
    }

    case 'get_restaurant_list': {
      const tier = TIERS.includes(args.tier as TierLevel) ? (args.tier as TierLevel) : undefined;
      let list = await repo.listRestaurants({ includeDrafts: Boolean(args.include_drafts), tier });
      if (args.sort_by === 'total_score') {
        list = [...list].sort((a, b) => (b.scores.total_score ?? -1) - (a.scores.total_score ?? -1));
      }
      return { ok: true, count: list.length, restaurants: list.map(summarize) };
    }

    case 'calculate_restaurant_score': {
      let scores = {
        krapao_score: numOrNull(args.krapao_score) ?? null,
        crispy_pork_score: numOrNull(args.crispy_pork_score) ?? null,
        fried_egg_score: numOrNull(args.fried_egg_score) ?? null,
        value_score: numOrNull(args.value_score) ?? null,
      };
      let source = 'owner_provided_in_message';
      if (args.restaurant_id) {
        const r = await repo.getRestaurantById(str(args.restaurant_id));
        if (!r) return { ok: false, error: 'ไม่พบร้านอาหาร' };
        scores = {
          krapao_score: r.scores.krapao_score,
          crispy_pork_score: r.scores.crispy_pork_score,
          fried_egg_score: r.scores.fried_egg_score,
          value_score: r.scores.value_score,
        };
        source = 'owner_scores_in_db';
      }
      const total = calculateTotalScore(scores);
      return {
        ok: total !== null,
        total_score: total,
        formula: '(Krapao×0.30)+(CrispyPork×0.30)+(FriedEgg×0.25)+(Value×0.15)',
        suggested_tier: suggestTierFromTotalScore(total),
        source,
        ...(total === null ? { error: 'คะแนนไม่ครบ 4 หมวด — เจ้าของต้องให้คะแนนก่อน' } : {}),
      };
    }

    case 'update_tier': {
      const reason = str(args.reason) || 'จัดอันดับโดยน้องกรอกตามคำสั่งผู้ใช้';
      if (args.mode === 'single') {
        const tier = args.tier as TierLevel;
        if (!TIERS.includes(tier)) return { ok: false, error: 'tier ไม่ถูกต้อง' };
        const r = await repo.getRestaurantById(str(args.restaurant_id));
        if (!r) return { ok: false, error: 'ไม่พบร้านอาหาร' };
        const res = await repo.saveBatchTierRankings(
          [{ restaurant_id: r.id, tier, rank_order: r.rank_order }],
          'nong-krok',
          reason
        );
        return { ok: true, updated: [{ restaurant_id: r.id, name: r.name, tier }], skipped_no_score: [], ...res };
      }
      if (args.mode === 'auto_by_score') {
        const list = await repo.listRestaurants({ includeDrafts: false });
        const scored = list
          .filter((r) => r.scores.total_score !== null)
          .sort((a, b) => (b.scores.total_score ?? 0) - (a.scores.total_score ?? 0));
        const skipped = list.filter((r) => r.scores.total_score === null).map((r) => r.name);
        const counters: Record<string, number> = {};
        const items = scored.map((r) => {
          const tier = suggestTierFromTotalScore(r.scores.total_score);
          counters[tier] = (counters[tier] ?? -1) + 1;
          return { restaurant_id: r.id, tier, rank_order: counters[tier], name: r.name, total: r.scores.total_score };
        });
        const res = await repo.saveBatchTierRankings(
          items.map(({ restaurant_id, tier, rank_order }) => ({ restaurant_id, tier, rank_order })),
          'nong-krok',
          reason
        );
        return {
          ok: true,
          updated: items.map((i) => ({ restaurant_id: i.restaurant_id, name: i.name, tier: i.tier, total_score: i.total })),
          skipped_no_score: skipped,
          ...res,
        };
      }
      return { ok: false, error: 'mode ต้องเป็น single หรือ auto_by_score' };
    }

    case 'get_restaurant_map_data': {
      const tier = TIERS.includes(args.tier as TierLevel) ? (args.tier as TierLevel) : undefined;
      const maxKm = typeof args.near_burapha_km === 'number' ? args.near_burapha_km : Infinity;
      const list = await repo.listRestaurants({ includeDrafts: false, tier });
      const points = list
        .filter((r) => r.latitude !== null && r.longitude !== null)
        .map((r) => ({
          id: r.id,
          name: r.name,
          tier: r.tier,
          latitude: r.latitude as number,
          longitude: r.longitude as number,
          distance_from_burapha_km:
            Math.round(haversineMeters(BURAPHA.lat, BURAPHA.lng, r.latitude!, r.longitude!) / 10) / 100,
          google_maps_url: r.google_maps_url,
        }))
        .filter((p) => p.distance_from_burapha_km <= maxKm)
        .sort((a, b) => a.distance_from_burapha_km - b.distance_from_burapha_km);
      return { ok: true, points };
    }

    case 'publish_restaurant': {
      const r = await repo.getRestaurantById(str(args.restaurant_id));
      if (!r) return { ok: false, error: 'ไม่พบร้านอาหาร' };
      if (r.status === 'published') return { ok: false, error: 'ร้านนี้เผยแพร่อยู่แล้ว' };
      const existing = (await repo.listPendingActions()).find(
        (p) => p.restaurant_id === r.id && p.status === 'pending'
      );
      if (existing) {
        return { ok: true, pending_action_id: existing.id, status: 'awaiting_owner_approval' };
      }
      const pending = await repo.createPendingAction({
        restaurant_id: r.id,
        session_id: ctx.sessionId,
        action_type: 'PUBLISH',
        proposed_payload: { ...summarize(r), note: str(args.note) },
        fact_vs_inferred: { verified_facts: [], inferred_or_missing: [] },
        data_source: r.data_source,
      });
      return { ok: true, pending_action_id: pending.id, status: 'awaiting_owner_approval' };
    }

    default:
      return { ok: false, error: `ไม่รู้จัก tool: ${name}` };
  }
}
