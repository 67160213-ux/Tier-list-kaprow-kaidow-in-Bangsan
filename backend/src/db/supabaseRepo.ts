import { createClient, SupabaseClient } from '@supabase/supabase-js';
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

export class SupabaseRepository implements DatabaseRepository {
  public readonly mode = 'supabase' as const;
  private readonly client: SupabaseClient;

  constructor(supabaseUrl: string, serviceRoleKey: string) {
    this.client = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });
  }

  private mapRow(row: Record<string, unknown>): RestaurantRecord {
    const rawScore = Array.isArray(row.restaurant_scores)
      ? row.restaurant_scores[0]
      : (row.restaurant_scores as Record<string, unknown> | null);

    return {
      id: String(row.id),
      name: String(row.name),
      storefront_image_url: String(row.storefront_image_url || ''),
      food_image_url: String(row.food_image_url || ''),
      address: String(row.address || ''),
      latitude: row.latitude !== null ? Number(row.latitude) : null,
      longitude: row.longitude !== null ? Number(row.longitude) : null,
      google_maps_url: String(row.google_maps_url || ''),
      price_min: row.price_min !== null ? Number(row.price_min) : null,
      price_max: row.price_max !== null ? Number(row.price_max) : null,
      price_range: String(row.price_range || ''),
      opening_hours: row.opening_hours ? String(row.opening_hours) : null,
      scores: {
        krapao_score: rawScore?.krapao_score != null ? Number(rawScore.krapao_score) : null,
        crispy_pork_score:
          rawScore?.crispy_pork_score != null ? Number(rawScore.crispy_pork_score) : null,
        fried_egg_score:
          rawScore?.fried_egg_score != null ? Number(rawScore.fried_egg_score) : null,
        value_score: rawScore?.value_score != null ? Number(rawScore.value_score) : null,
        total_score: rawScore?.total_score != null ? Number(rawScore.total_score) : null,
        scored_by: (rawScore?.scored_by as 'owner' | null) || null,
        updated_at: String(rawScore?.updated_at || row.updated_at),
      },
      tier: (row.tier as TierLevel) || 'UNRANKED',
      rank_order: Number(row.rank_order || 0),
      visited_date: row.visited_date ? String(row.visited_date) : null,
      personal_notes: String(row.personal_notes || ''),
      data_source: String(row.data_source || ''),
      is_verified_fact: Boolean(row.is_verified_fact),
      status: (row.status as 'draft' | 'published' | 'archived') || 'draft',
      images: (row.restaurant_images as RestaurantImageRecord[]) || [],
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    };
  }

  async listRestaurants(options?: {
    includeDrafts?: boolean;
    tier?: TierLevel;
    query?: string;
  }): Promise<RestaurantRecord[]> {
    let q = this.client
      .from('restaurants')
      .select('*, restaurant_scores(*), restaurant_images(*)')
      .order('rank_order', { ascending: true });

    if (!options?.includeDrafts) {
      q = q.eq('status', 'published');
    }
    if (options?.tier) {
      q = q.eq('tier', options.tier);
    }
    if (options?.query?.trim()) {
      const term = `%${options.query.trim()}%`;
      q = q.or(`name.ilike.${term},address.ilike.${term}`);
    }

    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data || []).map((r) => this.mapRow(r as Record<string, unknown>));
  }

  async getRestaurantById(id: string): Promise<RestaurantRecord | null> {
    const { data, error } = await this.client
      .from('restaurants')
      .select('*, restaurant_scores(*), restaurant_images(*)')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? this.mapRow(data as Record<string, unknown>) : null;
  }

  async createRestaurant(input: CreateRestaurantInput): Promise<RestaurantRecord> {
    const { data: created, error } = await this.client
      .from('restaurants')
      .insert({
        name: input.name,
        storefront_image_url: input.storefront_image_url || '',
        food_image_url: input.food_image_url || '',
        address: input.address,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        google_maps_url: input.google_maps_url || '',
        price_min: input.price_min ?? null,
        price_max: input.price_max ?? null,
        price_range: input.price_range,
        opening_hours: input.opening_hours ?? null,
        tier: input.tier || 'UNRANKED',
        rank_order: input.rank_order ?? 0,
        visited_date: input.visited_date ?? null,
        personal_notes: input.personal_notes || '',
        data_source: input.data_source,
        is_verified_fact: input.is_verified_fact ?? true,
        status: input.status || 'draft',
      })
      .select('*')
      .single();

    if (error || !created) throw new Error(error?.message || 'สร้างร้านไม่สำเร็จ');

    if (input.scores) {
      calculateTotalScore(input.scores);
      await this.client.from('restaurant_scores').upsert({
        restaurant_id: created.id,
        krapao_score: input.scores.krapao_score,
        crispy_pork_score: input.scores.crispy_pork_score,
        fried_egg_score: input.scores.fried_egg_score,
        value_score: input.scores.value_score,
        scored_by: input.scores.scored_by || 'owner',
      });
    }

    const full = await this.getRestaurantById(created.id);
    if (!full) throw new Error('โหลดร้านที่เพิ่งสร้างไม่สำเร็จ');
    return full;
  }

  async updateRestaurant(
    id: string,
    patch: Partial<CreateRestaurantInput>,
    changeSource: 'board_ui' | 'nong-krok' | 'admin' = 'admin'
  ): Promise<RestaurantRecord> {
    const existing = await this.getRestaurantById(id);
    if (!existing) throw new Error(`ไม่พบร้านอาหาร ID: ${id}`);

    const { scores, ...fields } = patch;
    if (Object.keys(fields).length > 0) {
      const { error } = await this.client.from('restaurants').update(fields).eq('id', id);
      if (error) throw new Error(error.message);
    }

    if (scores) {
      calculateTotalScore(scores);
      const { error } = await this.client.from('restaurant_scores').upsert(
        {
          restaurant_id: id,
          krapao_score: scores.krapao_score,
          crispy_pork_score: scores.crispy_pork_score,
          fried_egg_score: scores.fried_egg_score,
          value_score: scores.value_score,
          scored_by: scores.scored_by || 'owner',
        },
        { onConflict: 'restaurant_id' }
      );
      if (error) throw new Error(error.message);
    }

    if (patch.tier && patch.tier !== existing.tier) {
      await this.client.from('tier_rankings').insert({
        restaurant_id: id,
        previous_tier: existing.tier,
        new_tier: patch.tier,
        rank_order: patch.rank_order ?? existing.rank_order,
        change_source: changeSource,
        reason: 'อัปเดตข้อมูลร้าน / ระดับ Tier',
      });
    }

    const full = await this.getRestaurantById(id);
    if (!full) throw new Error('โหลดข้อมูลหลังอัปเดตไม่สำเร็จ');
    return full;
  }

  async deleteRestaurant(id: string): Promise<boolean> {
    const { error } = await this.client.from('restaurants').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  }

  async addRestaurantImage(
    restaurantId: string,
    img: Omit<RestaurantImageRecord, 'id' | 'restaurant_id' | 'created_at'>
  ): Promise<RestaurantImageRecord> {
    const { data, error } = await this.client
      .from('restaurant_images')
      .insert({ restaurant_id: restaurantId, ...img })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'บันทึกรูปภาพไม่สำเร็จ');
    return data as RestaurantImageRecord;
  }

  async saveBatchTierRankings(
    items: Array<{ restaurant_id: string; tier: TierLevel; rank_order: number }>,
    source: 'board_ui' | 'nong-krok' | 'admin',
    reason: string
  ): Promise<{ updatedAt: string }> {
    const now = new Date().toISOString();
    for (const item of items) {
      const existing = await this.getRestaurantById(item.restaurant_id);
      if (!existing) continue;
      if (existing.tier !== item.tier) {
        await this.client.from('tier_rankings').insert({
          restaurant_id: item.restaurant_id,
          previous_tier: existing.tier,
          new_tier: item.tier,
          rank_order: item.rank_order,
          change_source: source,
          reason,
        });
      }
      await this.client
        .from('restaurants')
        .update({ tier: item.tier, rank_order: item.rank_order })
        .eq('id', item.restaurant_id);
    }
    return { updatedAt: now };
  }

  async listTierHistory(restaurantId?: string): Promise<TierRankingRecord[]> {
    let q = this.client
      .from('tier_rankings')
      .select('*, restaurants(name)')
      .order('created_at', { ascending: false })
      .limit(50);
    if (restaurantId) q = q.eq('restaurant_id', restaurantId);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data || []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      restaurant_id: String(row.restaurant_id),
      restaurant_name: (row.restaurants as { name?: string } | null)?.name,
      previous_tier: (row.previous_tier as TierLevel | null) || null,
      new_tier: row.new_tier as TierLevel,
      rank_order: Number(row.rank_order || 0),
      change_source: row.change_source as 'board_ui' | 'nong-krok' | 'admin',
      reason: String(row.reason || ''),
      created_at: String(row.created_at),
    }));
  }

  async logAgentAction(
    entry: Omit<AgentLogRecord, 'id' | 'created_at'>
  ): Promise<AgentLogRecord> {
    const { data, error } = await this.client
      .from('agent_logs')
      .insert(entry)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'บันทึก Agent Log ไม่สำเร็จ');
    return data as AgentLogRecord;
  }

  async listAgentLogs(limit = 50): Promise<AgentLogRecord[]> {
    const { data, error } = await this.client
      .from('agent_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data || []) as AgentLogRecord[];
  }

  async createPendingAction(
    entry: Omit<
      AgentPendingActionRecord,
      'id' | 'status' | 'review_note' | 'created_at' | 'reviewed_at'
    >
  ): Promise<AgentPendingActionRecord> {
    const { data, error } = await this.client
      .from('agent_pending_actions')
      .insert(entry)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'สร้าง Pending Action ไม่สำเร็จ');
    return data as AgentPendingActionRecord;
  }

  async listPendingActions(): Promise<AgentPendingActionRecord[]> {
    const { data, error } = await this.client
      .from('agent_pending_actions')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []) as AgentPendingActionRecord[];
  }

  async getPendingActionById(id: string): Promise<AgentPendingActionRecord | null> {
    const { data, error } = await this.client
      .from('agent_pending_actions')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as AgentPendingActionRecord) || null;
  }

  async updatePendingActionStatus(
    id: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ): Promise<AgentPendingActionRecord> {
    const { data, error } = await this.client
      .from('agent_pending_actions')
      .update({
        status,
        review_note: reviewNote || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'อัปเดตสถานะไม่สำเร็จ');
    return data as AgentPendingActionRecord;
  }
}
