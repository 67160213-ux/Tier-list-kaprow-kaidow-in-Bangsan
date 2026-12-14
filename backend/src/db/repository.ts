export type TierLevel = 'S' | 'A' | 'B' | 'C' | 'D' | 'UNRANKED';
export type RestaurantStatus = 'draft' | 'published' | 'archived';

export interface RestaurantScoreRecord {
  krapao_score: number | null;
  crispy_pork_score: number | null;
  fried_egg_score: number | null;
  value_score: number | null;
  total_score: number | null;
  scored_by: 'owner' | 'owner_authorized_external' | null;
  updated_at: string;
}

export interface RestaurantImageRecord {
  id: string;
  restaurant_id: string;
  image_type: 'storefront' | 'food' | 'menu';
  image_url: string;
  storage_path: string | null;
  source_attribution: string;
  is_primary: boolean;
  created_at: string;
}

export interface RestaurantRecord {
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
  scores: RestaurantScoreRecord;
  tier: TierLevel;
  rank_order: number;
  visited_date: string | null;
  personal_notes: string;
  data_source: string;
  is_verified_fact: boolean;
  status: RestaurantStatus;
  images: RestaurantImageRecord[];
  created_at: string;
  updated_at: string;
}

export interface TierRankingRecord {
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

export interface AgentLogRecord {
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

export interface AgentPendingActionRecord {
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
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface CreateRestaurantInput {
  name: string;
  storefront_image_url?: string;
  food_image_url?: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  google_maps_url?: string;
  price_min?: number | null;
  price_max?: number | null;
  price_range: string;
  opening_hours?: string | null;
  tier?: TierLevel;
  rank_order?: number;
  visited_date?: string | null;
  personal_notes?: string;
  data_source: string;
  is_verified_fact?: boolean;
  status?: RestaurantStatus;
  scores?: {
    krapao_score: number | null;
    crispy_pork_score: number | null;
    fried_egg_score: number | null;
    value_score: number | null;
    scored_by?: 'owner' | 'owner_authorized_external' | null;
  };
}

export interface DatabaseRepository {
  readonly mode: 'supabase' | 'local-persistent-json';
  listRestaurants(options?: {
    includeDrafts?: boolean;
    tier?: TierLevel;
    query?: string;
  }): Promise<RestaurantRecord[]>;
  getRestaurantById(id: string): Promise<RestaurantRecord | null>;
  createRestaurant(input: CreateRestaurantInput): Promise<RestaurantRecord>;
  updateRestaurant(
    id: string,
    patch: Partial<CreateRestaurantInput>,
    changeSource?: 'board_ui' | 'nong-krok' | 'admin'
  ): Promise<RestaurantRecord>;
  deleteRestaurant(id: string): Promise<boolean>;
  addRestaurantImage(
    restaurantId: string,
    img: Omit<RestaurantImageRecord, 'id' | 'restaurant_id' | 'created_at'>
  ): Promise<RestaurantImageRecord>;
  saveBatchTierRankings(
    items: Array<{ restaurant_id: string; tier: TierLevel; rank_order: number }>,
    source: 'board_ui' | 'nong-krok' | 'admin',
    reason: string
  ): Promise<{ updatedAt: string }>;
  listTierHistory(restaurantId?: string): Promise<TierRankingRecord[]>;
  logAgentAction(
    entry: Omit<AgentLogRecord, 'id' | 'created_at'>
  ): Promise<AgentLogRecord>;
  listAgentLogs(limit?: number): Promise<AgentLogRecord[]>;
  createPendingAction(
    entry: Omit<AgentPendingActionRecord, 'id' | 'status' | 'review_note' | 'created_at' | 'reviewed_at'>
  ): Promise<AgentPendingActionRecord>;
  listPendingActions(): Promise<AgentPendingActionRecord[]>;
  getPendingActionById(id: string): Promise<AgentPendingActionRecord | null>;
  updatePendingActionStatus(
    id: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ): Promise<AgentPendingActionRecord>;
}
