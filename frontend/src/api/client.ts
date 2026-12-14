import {
  AgentChatResponse,
  AgentLogEntry,
  AgentPendingAction,
  Restaurant,
  TierLevel,
  TierRankingHistory,
} from '../types';
import { calculateOfficialTotalScore } from '../utils/exportUtils';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';
const ADMIN_TOKEN_STORAGE_KEY = 'bangsaen_krapao_admin_token';
const STATIC_CACHE_KEY = 'bangsaen_krapao_static_cache_v1';

export function getStoredAdminToken(): string {
  return localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || 'bangsaen-owner-dev-token';
}

export function setStoredAdminToken(token: string): void {
  localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token.trim());
}

const STATIC_FALLBACK_RESTAURANTS: Restaurant[] = [
  {
    id: 'rest-bs-001',
    name: 'กะเพราหมูกรอบซอยสดใส (เจ้าเก่าหน้า ม.บูรพา)',
    storefront_image_url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80',
    food_image_url: 'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?auto=format&fit=crop&w=900&q=80',
    address: 'ซอยสดใส (ถนนลงหาดบางแสน ซอย 14) ต.แสนสุข อ.เมืองชลบุรี จ.ชลบุรี',
    latitude: 13.2779,
    longitude: 100.9258,
    google_maps_url: 'https://www.google.com/maps/search/?api=1&query=13.2779,100.9258',
    price_min: 60,
    price_max: 75,
    price_range: '60 - 75 บาท',
    opening_hours: '10:00 - 20:30 น.',
    scores: {
      krapao_score: 9.4,
      crispy_pork_score: 9.6,
      fried_egg_score: 9.2,
      value_score: 9.5,
      total_score: 9.43,
      scored_by: 'owner',
    },
    tier: 'S',
    rank_order: 0,
    visited_date: '2026-11-20',
    personal_notes: 'ผัดแห้งพริกแห้งหอมกระทะชัดเจน หมูกรอบหนังฟูไม่แข็ง ไข่ดาวเป็ดกรอบขอบเยิ้มกลาง',
    data_source: 'สำรวจจริงโดยเจ้าของบอร์ด (Owner Field Review - ซอยสดใส บางแสน)',
    is_verified_fact: true,
    status: 'published',
    created_at: '2026-11-20T12:00:00.000Z',
    updated_at: '2026-12-10T10:30:00.000Z',
  },
  {
    id: 'rest-bs-002',
    name: 'ครัวป้าแดง กะเพราเตาถ่าน หาดวอนนภา',
    storefront_image_url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
    food_image_url: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=900&q=80',
    address: 'ถนนบางแสนล่าง (โซนหาดวอนนภา) ต.แสนสุข อ.เมืองชลบุรี จ.ชลบุรี',
    latitude: 13.2708,
    longitude: 100.9225,
    google_maps_url: 'https://www.google.com/maps/search/?api=1&query=13.2708,100.9225',
    price_min: 65,
    price_max: 85,
    price_range: '65 - 85 บาท',
    opening_hours: '09:30 - 19:30 น.',
    scores: {
      krapao_score: 9.5,
      crispy_pork_score: 9.0,
      fried_egg_score: 9.1,
      value_score: 8.8,
      total_score: 9.15,
      scored_by: 'owner',
    },
    tier: 'S',
    rank_order: 1,
    visited_date: '2026-11-28',
    personal_notes: 'กลิ่นใบกะเพราแดงฉุนสะใจ ผัดเตาถ่านไฟแรง หมูกรอบชิ้นหนา',
    data_source: 'สำรวจจริงโดยเจ้าของบอร์ด (Owner Field Review - หาดวอนนภา)',
    is_verified_fact: true,
    status: 'published',
    created_at: '2026-11-28T11:00:00.000Z',
    updated_at: '2026-12-10T10:30:00.000Z',
  },
  {
    id: 'rest-bs-003',
    name: 'เฮียหมูกรอบ ซอยซีไซด์ บางแสน',
    storefront_image_url: 'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=900&q=80',
    food_image_url: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=80',
    address: 'ซอยซีไซด์ ถนนลงหาดบางแสน ต.แสนสุข อ.เมืองชลบุรี จ.ชลบุรี',
    latitude: 13.2836,
    longitude: 100.9196,
    google_maps_url: 'https://www.google.com/maps/search/?api=1&query=13.2836,100.9196',
    price_min: 70,
    price_max: 90,
    price_range: '70 - 90 บาท',
    opening_hours: '10:30 - 21:00 น.',
    scores: {
      krapao_score: 8.4,
      crispy_pork_score: 9.3,
      fried_egg_score: 8.5,
      value_score: 8.2,
      total_score: 8.67,
      scored_by: 'owner',
    },
    tier: 'A',
    rank_order: 0,
    visited_date: '2026-12-01',
    personal_notes: 'หมูกรอบย่างหนังกรอบโดดเด่นมาก ซอสผัดออกเค็มหวานนิดๆ',
    data_source: 'สำรวจจริงโดยเจ้าของบอร์ด (Owner Field Review - ซอยซีไซด์)',
    is_verified_fact: true,
    status: 'published',
    created_at: '2026-12-01T13:00:00.000Z',
    updated_at: '2026-12-10T10:30:00.000Z',
  },
  {
    id: 'rest-bs-004',
    name: 'กะเพราถาดจัมโบ้ หลัง ม.บูรพา (ประตูลีลา)',
    storefront_image_url: 'https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?auto=format&fit=crop&w=900&q=80',
    food_image_url: 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=900&q=80',
    address: 'ถนนเนตรดี (หลัง ม.บูรพา ใกล้ประตูลีลา) ต.แสนสุข อ.เมืองชลบุรี',
    latitude: 13.2852,
    longitude: 100.9301,
    google_maps_url: 'https://www.google.com/maps/search/?api=1&query=13.2852,100.9301',
    price_min: 55,
    price_max: 70,
    price_range: '55 - 70 บาท',
    opening_hours: '11:00 - 22:00 น.',
    scores: {
      krapao_score: 7.9,
      crispy_pork_score: 7.8,
      fried_egg_score: 8.2,
      value_score: 9.4,
      total_score: 8.17,
      scored_by: 'owner',
    },
    tier: 'B',
    rank_order: 0,
    visited_date: '2026-12-04',
    personal_notes: 'ให้ปริมาณเยอะมาก ขวัญใจนิสิต ม.บูรพา ความคุ้มค่าเต็มสิบ',
    data_source: 'สำรวจจริงโดยเจ้าของบอร์ด (Owner Field Review - หลัง ม.บูรพา)',
    is_verified_fact: true,
    status: 'published',
    created_at: '2026-12-04T18:00:00.000Z',
    updated_at: '2026-12-10T10:30:00.000Z',
  },
  {
    id: 'rest-bs-005',
    name: 'ตามสั่งเจ๊หน่อย หนองมน-บางแสน',
    storefront_image_url: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=900&q=80',
    food_image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
    address: 'ใกล้ตลาดหนองมน ถนนสุขุมวิท ต.แสนสุข อ.เมืองชลบุรี',
    latitude: 13.2904,
    longitude: 100.9389,
    google_maps_url: 'https://www.google.com/maps/search/?api=1&query=13.2904,100.9389',
    price_min: 55,
    price_max: 65,
    price_range: '55 - 65 บาท',
    opening_hours: '08:00 - 17:00 น.',
    scores: {
      krapao_score: 7.2,
      crispy_pork_score: 6.8,
      fried_egg_score: 7.5,
      value_score: 8.0,
      total_score: 7.28,
      scored_by: 'owner',
    },
    tier: 'C',
    rank_order: 0,
    visited_date: '2026-12-06',
    personal_notes: 'รสชาติมาตรฐาน ใส่ถั่วฝักยาวเล็กน้อย หมูกรอบบางวันหนังดรอปลง',
    data_source: 'สำรวจจริงโดยเจ้าของบอร์ด (Owner Field Review - ตลาดหนองมน)',
    is_verified_fact: true,
    status: 'published',
    created_at: '2026-12-06T12:15:00.000Z',
    updated_at: '2026-12-10T10:30:00.000Z',
  },
];

function getStaticCache(): Restaurant[] {
  try {
    const raw = localStorage.getItem(STATIC_CACHE_KEY);
    if (raw) return JSON.parse(raw) as Restaurant[];
  } catch {
    // ignore
  }
  return STATIC_FALLBACK_RESTAURANTS;
}

function saveStaticCache(list: Restaurant[]) {
  try {
    localStorage.setItem(STATIC_CACHE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-admin-token': getStoredAdminToken(),
    ...((init?.headers as Record<string, string>) || {}),
  };
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(errBody.error || errBody.message || `API Error (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const apiClient = {
  async checkHealth(): Promise<{
    online: boolean;
    storageMode: string;
    llmProvider: string;
    lastUpdated: string;
  }> {
    try {
      const data = await requestJson<{
        status: string;
        storageMode: string;
        llmProvider: string;
        timestamp: string;
      }>('/health');
      return {
        online: data.status === 'ok',
        storageMode: data.storageMode,
        llmProvider: data.llmProvider,
        lastUpdated: data.timestamp,
      };
    } catch {
      return {
        online: false,
        storageMode: 'github-pages-static-cache',
        llmProvider: 'offline-demo',
        lastUpdated: new Date().toISOString(),
      };
    }
  },

  async getRestaurants(includeDrafts = false): Promise<{
    restaurants: Restaurant[];
    lastUpdated: string;
    isLiveBackend: boolean;
  }> {
    try {
      const query = includeDrafts ? '?includeDrafts=true' : '';
      const data = await requestJson<{ restaurants: Restaurant[]; lastUpdated: string }>(
        `/restaurants${query}`
      );
      saveStaticCache(data.restaurants);
      return {
        restaurants: data.restaurants,
        lastUpdated: data.lastUpdated,
        isLiveBackend: true,
      };
    } catch {
      const cached = getStaticCache().filter((r) => includeDrafts || r.status === 'published');
      return {
        restaurants: cached,
        lastUpdated: cached[0]?.updated_at || new Date().toISOString(),
        isLiveBackend: false,
      };
    }
  },

  async getRestaurantById(id: string): Promise<{
    restaurant: Restaurant;
    history: TierRankingHistory[];
  }> {
    try {
      return await requestJson<{ restaurant: Restaurant; history: TierRankingHistory[] }>(
        `/restaurants/${id}`
      );
    } catch {
      const found = getStaticCache().find((r) => r.id === id);
      if (!found) throw new Error('ไม่พบร้านอาหารนี้ในระบบ');
      return { restaurant: found, history: [] };
    }
  },

  async createRestaurant(payload: Omit<Partial<Restaurant>, 'scores'> & { scores?: Partial<Restaurant['scores']> }): Promise<Restaurant> {
    try {
      const data = await requestJson<{ restaurant: Restaurant }>('/restaurants', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return data.restaurant;
    } catch (err) {
      // If offline static mode on GitHub Pages, persist in localStorage cache
      if (String(err).includes('Failed to fetch')) {
        const list = getStaticCache();
        const k = payload.scores?.krapao_score ?? null;
        const c = payload.scores?.crispy_pork_score ?? null;
        const f = payload.scores?.fried_egg_score ?? null;
        const v = payload.scores?.value_score ?? null;
        const created: Restaurant = {
          id: `rest-local-${Date.now()}`,
          name: payload.name || 'ร้านใหม่',
          storefront_image_url:
            payload.storefront_image_url ||
            'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80',
          food_image_url:
            payload.food_image_url ||
            'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?auto=format&fit=crop&w=900&q=80',
          address: payload.address || 'บางแสน ชลบุรี',
          latitude: payload.latitude ?? 13.2815,
          longitude: payload.longitude ?? 100.9242,
          google_maps_url: payload.google_maps_url || '',
          price_min: payload.price_min ?? 60,
          price_max: payload.price_max ?? 75,
          price_range: payload.price_range || '60 - 75 บาท',
          opening_hours: payload.opening_hours ?? null,
          scores: {
            krapao_score: k,
            crispy_pork_score: c,
            fried_egg_score: f,
            value_score: v,
            total_score: calculateOfficialTotalScore(k, c, f, v),
            scored_by: 'owner',
          },
          tier: payload.tier || 'UNRANKED',
          rank_order: list.length,
          visited_date: payload.visited_date ?? null,
          personal_notes: payload.personal_notes || '',
          data_source: payload.data_source || 'บันทึกผ่านหน้าเว็บ',
          is_verified_fact: true,
          status: payload.status || 'published',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        saveStaticCache([created, ...list]);
        return created;
      }
      throw err;
    }
  },

  async updateRestaurant(
    id: string,
    payload: Omit<Partial<Restaurant>, 'scores'> & { scores?: Partial<Restaurant['scores']> }
  ): Promise<Restaurant> {
    const data = await requestJson<{ restaurant: Restaurant }>(`/restaurants/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return data.restaurant;
  },

  async deleteRestaurant(id: string): Promise<void> {
    await requestJson(`/restaurants/${id}`, { method: 'DELETE' });
  },

  async saveTierBoard(
    rankings: Array<{ restaurant_id: string; tier: TierLevel; rank_order: number }>,
    reason = 'อัปเดตบอร์ดจัดอันดับ'
  ): Promise<{ updatedAt: string }> {
    try {
      return await requestJson<{ updatedAt: string }>('/tiers/rankings', {
        method: 'PUT',
        body: JSON.stringify({ rankings, reason }),
      });
    } catch (err) {
      if (String(err).includes('Failed to fetch')) {
        const list = getStaticCache().map((r) => {
          const hit = rankings.find((x) => x.restaurant_id === r.id);
          return hit
            ? { ...r, tier: hit.tier, rank_order: hit.rank_order, updated_at: new Date().toISOString() }
            : r;
        });
        saveStaticCache(list);
        return { updatedAt: new Date().toISOString() };
      }
      throw err;
    }
  },

  async getTierHistory(): Promise<TierRankingHistory[]> {
    try {
      const data = await requestJson<{ history: TierRankingHistory[] }>('/tiers/history');
      return data.history;
    } catch {
      return [];
    }
  },

  async chatWithNongKrok(message: string, sessionId: string): Promise<AgentChatResponse> {
    return requestJson<AgentChatResponse>('/agent/chat', {
      method: 'POST',
      body: JSON.stringify({ message, sessionId }),
    });
  },

  async getAdminDashboard(): Promise<{
    pendingActions: AgentPendingAction[];
    agentLogs: AgentLogEntry[];
    history: TierRankingHistory[];
  }> {
    try {
      return await requestJson<{
        pendingActions: AgentPendingAction[];
        agentLogs: AgentLogEntry[];
        history: TierRankingHistory[];
      }>('/admin/overview');
    } catch {
      return { pendingActions: [], agentLogs: [], history: [] };
    }
  },

  async reviewPendingAction(
    actionId: string,
    decision: 'approve' | 'reject',
    options?: {
      tier?: TierLevel;
      scores?: {
        krapao_score: number;
        crispy_pork_score: number;
        fried_egg_score: number;
        value_score: number;
      };
      review_note?: string;
    }
  ): Promise<{ status: string; restaurant?: Restaurant }> {
    return requestJson<{ status: string; restaurant?: Restaurant }>(
      `/admin/pending-actions/${actionId}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, ...options }),
      }
    );
  },
};
