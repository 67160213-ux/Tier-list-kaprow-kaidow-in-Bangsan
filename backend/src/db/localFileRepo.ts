import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { calculateTotalScore } from '../utils/scoring.js';
import {
  AgentLogRecord,
  AgentPendingActionRecord,
  CreateRestaurantInput,
  DatabaseRepository,
  RestaurantImageRecord,
  RestaurantRecord,
  TierLevel,
  TierRankingRecord,
} from './repository.js';
import { SEED_RESTAURANTS } from './seed.js';

interface LocalDbState {
  restaurants: RestaurantRecord[];
  tier_rankings: TierRankingRecord[];
  agent_logs: AgentLogRecord[];
  agent_pending_actions: AgentPendingActionRecord[];
}

export class LocalFileRepository implements DatabaseRepository {
  public readonly mode = 'local-persistent-json' as const;
  private readonly filePath: string;
  private state: LocalDbState;

  constructor(customFilePath?: string) {
    this.filePath =
      customFilePath ||
      path.resolve(process.cwd(), 'data', 'runtime-db.json');
    this.state = this.loadOrInit();
  }

  private loadOrInit(): LocalDbState {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        return JSON.parse(raw) as LocalDbState;
      }
    } catch {
      // recreate clean state below
    }
    const initial: LocalDbState = {
      restaurants: structuredClone(SEED_RESTAURANTS),
      tier_rankings: [],
      agent_logs: [],
      agent_pending_actions: [],
    };
    this.persist(initial);
    return initial;
  }

  private persist(nextState: LocalDbState = this.state) {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(nextState, null, 2), 'utf-8');
  }

  async listRestaurants(options?: {
    includeDrafts?: boolean;
    tier?: TierLevel;
    query?: string;
  }): Promise<RestaurantRecord[]> {
    const includeDrafts = options?.includeDrafts ?? false;
    const q = options?.query?.trim().toLowerCase() || '';

    return this.state.restaurants
      .filter((r) => {
        if (!includeDrafts && r.status !== 'published') return false;
        if (options?.tier && r.tier !== options.tier) return false;
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          r.address.toLowerCase().includes(q) ||
          r.personal_notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.rank_order - b.rank_order);
  }

  async getRestaurantById(id: string): Promise<RestaurantRecord | null> {
    return this.state.restaurants.find((r) => r.id === id) || null;
  }

  async createRestaurant(input: CreateRestaurantInput): Promise<RestaurantRecord> {
    const now = new Date().toISOString();
    const k = input.scores?.krapao_score ?? null;
    const c = input.scores?.crispy_pork_score ?? null;
    const f = input.scores?.fried_egg_score ?? null;
    const v = input.scores?.value_score ?? null;
    const total = calculateTotalScore({
      krapao_score: k,
      crispy_pork_score: c,
      fried_egg_score: f,
      value_score: v,
    });

    const record: RestaurantRecord = {
      id: `rest-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      storefront_image_url:
        input.storefront_image_url ||
        'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80',
      food_image_url:
        input.food_image_url ||
        'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?auto=format&fit=crop&w=900&q=80',
      address: input.address.trim(),
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      google_maps_url:
        input.google_maps_url ||
        (input.latitude && input.longitude
          ? `https://www.google.com/maps/search/?api=1&query=${input.latitude},${input.longitude}`
          : ''),
      price_min: input.price_min ?? null,
      price_max: input.price_max ?? null,
      price_range: input.price_range.trim(),
      opening_hours: input.opening_hours ?? null,
      scores: {
        krapao_score: k,
        crispy_pork_score: c,
        fried_egg_score: f,
        value_score: v,
        total_score: total,
        scored_by: total !== null ? input.scores?.scored_by || 'owner' : null,
        updated_at: now,
      },
      tier: input.tier || 'UNRANKED',
      rank_order: input.rank_order ?? this.state.restaurants.length,
      visited_date: input.visited_date ?? null,
      personal_notes: input.personal_notes || '',
      data_source: input.data_source,
      is_verified_fact: input.is_verified_fact ?? true,
      status: input.status || 'draft',
      images: [],
      created_at: now,
      updated_at: now,
    };

    this.state.restaurants.push(record);
    this.persist();
    return record;
  }

  async updateRestaurant(
    id: string,
    patch: Partial<CreateRestaurantInput>,
    changeSource: 'board_ui' | 'nong-krok' | 'admin' = 'admin'
  ): Promise<RestaurantRecord> {
    const idx = this.state.restaurants.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`ไม่พบร้านอาหาร ID: ${id}`);

    const existing = this.state.restaurants[idx];
    const now = new Date().toISOString();

    let nextScores = existing.scores;
    if (patch.scores) {
      const k = patch.scores.krapao_score !== undefined ? patch.scores.krapao_score : existing.scores.krapao_score;
      const c = patch.scores.crispy_pork_score !== undefined ? patch.scores.crispy_pork_score : existing.scores.crispy_pork_score;
      const f = patch.scores.fried_egg_score !== undefined ? patch.scores.fried_egg_score : existing.scores.fried_egg_score;
      const v = patch.scores.value_score !== undefined ? patch.scores.value_score : existing.scores.value_score;
      const total = calculateTotalScore({
        krapao_score: k,
        crispy_pork_score: c,
        fried_egg_score: f,
        value_score: v,
      });
      nextScores = {
        krapao_score: k,
        crispy_pork_score: c,
        fried_egg_score: f,
        value_score: v,
        total_score: total,
        scored_by: patch.scores.scored_by || existing.scores.scored_by || 'owner',
        updated_at: now,
      };
    }

    if (patch.tier && patch.tier !== existing.tier) {
      this.state.tier_rankings.unshift({
        id: `tr-${crypto.randomUUID().slice(0, 8)}`,
        restaurant_id: existing.id,
        restaurant_name: existing.name,
        previous_tier: existing.tier,
        new_tier: patch.tier,
        rank_order: patch.rank_order ?? existing.rank_order,
        change_source: changeSource,
        reason: 'อัปเดตข้อมูลร้าน / ระดับ Tier',
        created_at: now,
      });
    }

    const updated: RestaurantRecord = {
      ...existing,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      storefront_image_url: patch.storefront_image_url ?? existing.storefront_image_url,
      food_image_url: patch.food_image_url ?? existing.food_image_url,
      address: patch.address !== undefined ? patch.address.trim() : existing.address,
      latitude: patch.latitude !== undefined ? patch.latitude : existing.latitude,
      longitude: patch.longitude !== undefined ? patch.longitude : existing.longitude,
      google_maps_url: patch.google_maps_url ?? existing.google_maps_url,
      price_min: patch.price_min !== undefined ? patch.price_min : existing.price_min,
      price_max: patch.price_max !== undefined ? patch.price_max : existing.price_max,
      price_range: patch.price_range !== undefined ? patch.price_range.trim() : existing.price_range,
      opening_hours: patch.opening_hours !== undefined ? patch.opening_hours : existing.opening_hours,
      tier: patch.tier ?? existing.tier,
      rank_order: patch.rank_order ?? existing.rank_order,
      visited_date: patch.visited_date !== undefined ? patch.visited_date : existing.visited_date,
      personal_notes: patch.personal_notes ?? existing.personal_notes,
      data_source: patch.data_source ?? existing.data_source,
      is_verified_fact: patch.is_verified_fact ?? existing.is_verified_fact,
      status: patch.status ?? existing.status,
      scores: nextScores,
      updated_at: now,
    };

    this.state.restaurants[idx] = updated;
    this.persist();
    return updated;
  }

  async deleteRestaurant(id: string): Promise<boolean> {
    const before = this.state.restaurants.length;
    this.state.restaurants = this.state.restaurants.filter((r) => r.id !== id);
    if (this.state.restaurants.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  async addRestaurantImage(
    restaurantId: string,
    img: Omit<RestaurantImageRecord, 'id' | 'restaurant_id' | 'created_at'>
  ): Promise<RestaurantImageRecord> {
    const rest = await this.getRestaurantById(restaurantId);
    if (!rest) throw new Error(`ไม่พบร้านอาหาร ID: ${restaurantId}`);

    const record: RestaurantImageRecord = {
      id: `img-${crypto.randomUUID().slice(0, 8)}`,
      restaurant_id: restaurantId,
      ...img,
      created_at: new Date().toISOString(),
    };
    rest.images.push(record);
    if (img.image_type === 'food' && img.is_primary) {
      rest.food_image_url = img.image_url;
    } else if (img.image_type === 'storefront' && img.is_primary) {
      rest.storefront_image_url = img.image_url;
    }
    this.persist();
    return record;
  }

  async saveBatchTierRankings(
    items: Array<{ restaurant_id: string; tier: TierLevel; rank_order: number }>,
    source: 'board_ui' | 'nong-krok' | 'admin',
    reason: string
  ): Promise<{ updatedAt: string }> {
    const now = new Date().toISOString();
    for (const item of items) {
      const target = this.state.restaurants.find((r) => r.id === item.restaurant_id);
      if (!target) continue;
      if (target.tier !== item.tier) {
        this.state.tier_rankings.unshift({
          id: `tr-${crypto.randomUUID().slice(0, 8)}`,
          restaurant_id: target.id,
          restaurant_name: target.name,
          previous_tier: target.tier,
          new_tier: item.tier,
          rank_order: item.rank_order,
          change_source: source,
          reason,
          created_at: now,
        });
      }
      target.tier = item.tier;
      target.rank_order = item.rank_order;
      target.updated_at = now;
    }
    this.persist();
    return { updatedAt: now };
  }

  async listTierHistory(restaurantId?: string): Promise<TierRankingRecord[]> {
    if (restaurantId) {
      return this.state.tier_rankings.filter((t) => t.restaurant_id === restaurantId);
    }
    return this.state.tier_rankings.slice(0, 50);
  }

  async logAgentAction(
    entry: Omit<AgentLogRecord, 'id' | 'created_at'>
  ): Promise<AgentLogRecord> {
    const record: AgentLogRecord = {
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      ...entry,
      created_at: new Date().toISOString(),
    };
    this.state.agent_logs.unshift(record);
    this.persist();
    return record;
  }

  async listAgentLogs(limit = 50): Promise<AgentLogRecord[]> {
    return this.state.agent_logs.slice(0, limit);
  }

  async createPendingAction(
    entry: Omit<
      AgentPendingActionRecord,
      'id' | 'status' | 'review_note' | 'created_at' | 'reviewed_at'
    >
  ): Promise<AgentPendingActionRecord> {
    const record: AgentPendingActionRecord = {
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      ...entry,
      status: 'pending',
      review_note: null,
      created_at: new Date().toISOString(),
      reviewed_at: null,
    };
    this.state.agent_pending_actions.unshift(record);
    this.persist();
    return record;
  }

  async listPendingActions(): Promise<AgentPendingActionRecord[]> {
    return this.state.agent_pending_actions;
  }

  async getPendingActionById(id: string): Promise<AgentPendingActionRecord | null> {
    return this.state.agent_pending_actions.find((a) => a.id === id) || null;
  }

  async updatePendingActionStatus(
    id: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ): Promise<AgentPendingActionRecord> {
    const found = this.state.agent_pending_actions.find((a) => a.id === id);
    if (!found) throw new Error(`ไม่พบรายการรออนุมัติ ID: ${id}`);
    found.status = status;
    found.review_note = reviewNote || null;
    found.reviewed_at = new Date().toISOString();
    this.persist();
    return found;
  }
}
