import { Session } from '@supabase/supabase-js';
import { DEMO_RESTAURANTS } from '../data/demoData';
import { Restaurant, RestaurantFormInput, RestaurantVisit } from '../types';
import { calculateWeightedScore, slugifyRestaurantName, sortRestaurantsByRank } from '../utils/scoring';
import { RestaurantImportArraySchema } from '../utils/validation';
import { isSupabaseConfigured, supabase } from './supabase';

const LOCAL_DEMO_STORAGE_KEY = 'my_krapao_journey_local_v1';

function getLocalRestaurants(): Restaurant[] {
  try {
    const raw = localStorage.getItem(LOCAL_DEMO_STORAGE_KEY);
    if (raw) {
      return sortRestaurantsByRank(JSON.parse(raw) as Restaurant[]);
    }
  } catch {
    // ignore storage errors
  }
  return sortRestaurantsByRank(DEMO_RESTAURANTS);
}

function saveLocalRestaurants(items: Restaurant[]): void {
  try {
    localStorage.setItem(LOCAL_DEMO_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export const dataService = {
  isLiveSupabase(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  async getSession(): Promise<Session | null> {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session;
  },

  async signIn(email: string, password: string): Promise<Session> {
    if (!supabase) {
      throw new Error('ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY');
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      throw new Error(error?.message || 'เข้าสู่ระบบไม่สำเร็จ');
    }
    return data.session;
  },

  async signOut(): Promise<void> {
    if (supabase) {
      await supabase.auth.signOut();
    }
  },

  async listRestaurants(): Promise<{ restaurants: Restaurant[]; isDemoMode: boolean }> {
    if (supabase) {
      const { data, error } = await supabase
        .from('restaurants')
        .select('*')
        .order('total_score', { ascending: false });

      if (error) {
        throw new Error(error.message);
      }
      if (data && data.length > 0) {
        return { restaurants: data as Restaurant[], isDemoMode: false };
      }
      return { restaurants: [], isDemoMode: false };
    }

    return { restaurants: getLocalRestaurants(), isDemoMode: true };
  },

  async getRestaurantById(id: string): Promise<{
    restaurant: Restaurant | null;
    visits: RestaurantVisit[];
  }> {
    if (supabase) {
      const { data, error } = await supabase
        .from('restaurants')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) throw new Error(error.message);

      const { data: visits } = await supabase
        .from('restaurant_visits')
        .select('*')
        .eq('restaurant_id', id)
        .order('visit_date', { ascending: false });

      return {
        restaurant: (data as Restaurant) || null,
        visits: (visits as RestaurantVisit[]) || [],
      };
    }

    const found = getLocalRestaurants().find((r) => r.id === id) || null;
    return { restaurant: found, visits: [] };
  },

  async createRestaurant(input: RestaurantFormInput): Promise<Restaurant> {
    const total_score = calculateWeightedScore(input);
    const slug = input.slug?.trim() || slugifyRestaurantName(input.name);

    if (supabase) {
      const { data, error } = await supabase
        .from('restaurants')
        .insert({
          slug,
          name: input.name.trim(),
          area_zone: input.area_zone.trim(),
          address: input.address.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          price_thb: input.price_thb,
          cover_image_url: input.cover_image_url.trim(),
          gallery_urls: input.gallery_urls,
          visited_date: input.visited_date,
          notes: input.notes.trim(),
          score_krapao: input.score_krapao,
          score_crispy_pork: input.score_crispy_pork,
          score_fried_egg: input.score_fried_egg,
          score_rice: input.score_rice,
          score_harmony: input.score_harmony,
          score_value: input.score_value,
          score_cleanliness: input.score_cleanliness,
          is_favorite: input.is_favorite,
          is_demo: Boolean(input.is_demo),
          sync_source: 'dashboard',
        })
        .select('*')
        .single();

      if (error || !data) throw new Error(error?.message || 'บันทึกร้านอาหารไม่สำเร็จ');
      return data as Restaurant;
    }

    const list = getLocalRestaurants();
    const now = new Date().toISOString();
    const created: Restaurant = {
      id: `local-${Date.now()}`,
      slug,
      name: input.name.trim(),
      area_zone: input.area_zone.trim(),
      address: input.address.trim(),
      latitude: input.latitude,
      longitude: input.longitude,
      price_thb: input.price_thb,
      cover_image_url: input.cover_image_url.trim(),
      gallery_urls: input.gallery_urls,
      visited_date: input.visited_date,
      notes: input.notes.trim(),
      score_krapao: input.score_krapao,
      score_crispy_pork: input.score_crispy_pork,
      score_fried_egg: input.score_fried_egg,
      score_rice: input.score_rice,
      score_harmony: input.score_harmony,
      score_value: input.score_value,
      score_cleanliness: input.score_cleanliness,
      total_score,
      is_favorite: input.is_favorite,
      is_demo: Boolean(input.is_demo),
      version: 1,
      sync_source: 'dashboard',
      created_at: now,
      updated_at: now,
    };
    saveLocalRestaurants([created, ...list]);
    return created;
  },

  async updateRestaurant(id: string, input: RestaurantFormInput): Promise<Restaurant> {
    const total_score = calculateWeightedScore(input);

    if (supabase) {
      const { data, error } = await supabase
        .from('restaurants')
        .update({
          name: input.name.trim(),
          area_zone: input.area_zone.trim(),
          address: input.address.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          price_thb: input.price_thb,
          cover_image_url: input.cover_image_url.trim(),
          gallery_urls: input.gallery_urls,
          visited_date: input.visited_date,
          notes: input.notes.trim(),
          score_krapao: input.score_krapao,
          score_crispy_pork: input.score_crispy_pork,
          score_fried_egg: input.score_fried_egg,
          score_rice: input.score_rice,
          score_harmony: input.score_harmony,
          score_value: input.score_value,
          score_cleanliness: input.score_cleanliness,
          is_favorite: input.is_favorite,
          is_demo: Boolean(input.is_demo),
          sync_source: 'dashboard',
        })
        .eq('id', id)
        .select('*')
        .single();

      if (error || !data) throw new Error(error?.message || 'อัปเดตร้านไม่สำเร็จ');
      return data as Restaurant;
    }

    const list = getLocalRestaurants();
    const updatedList = list.map((r) =>
      r.id === id
        ? {
            ...r,
            ...input,
            total_score,
            version: r.version + 1,
            updated_at: new Date().toISOString(),
          }
        : r
    );
    saveLocalRestaurants(updatedList);
    const updated = updatedList.find((r) => r.id === id);
    if (!updated) throw new Error('ไม่พบร้านที่ต้องการแก้ไข');
    return updated;
  },

  async deleteRestaurant(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('restaurants').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }
    const list = getLocalRestaurants().filter((r) => r.id !== id);
    saveLocalRestaurants(list);
  },

  async uploadPhoto(file: File): Promise<string> {
    if (!supabase) {
      throw new Error('การอัปโหลดรูปภาพต้องเชื่อมต่อ Supabase Storage ก่อน (หรือใส่ URL รูปภาพโดยตรง)');
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const filePath = `dishes/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error } = await supabase.storage
      .from('krapao-photos')
      .upload(filePath, file, { upsert: false });

    if (error) throw new Error(error.message);

    const { data } = supabase.storage.from('krapao-photos').getPublicUrl(filePath);
    return data.publicUrl;
  },

  async importFromJson(rawJson: string): Promise<{ imported: number; skippedStale: number }> {
    const parsedJson = JSON.parse(rawJson);
    const validated = RestaurantImportArraySchema.parse(parsedJson);

    let imported = 0;
    let skippedStale = 0;

    if (supabase) {
      const { data: existingRows } = await supabase
        .from('restaurants')
        .select('slug, updated_at');

      const existingMap = new Map(
        (existingRows || []).map((r: { slug: string; updated_at: string }) => [r.slug, r.updated_at])
      );

      for (const item of validated) {
        const existingUpdatedAt = existingMap.get(item.slug);
        if (existingUpdatedAt && item.updated_at) {
          if (new Date(existingUpdatedAt).getTime() > new Date(item.updated_at).getTime()) {
            skippedStale += 1;
            continue;
          }
        }

        const { error } = await supabase.from('restaurants').upsert(
          {
            ...item,
            sync_source: 'dashboard',
            updated_at: item.updated_at || new Date().toISOString(),
          },
          { onConflict: 'slug' }
        );
        if (error) throw new Error(`Import "${item.name}" failed: ${error.message}`);
        imported += 1;
      }
      return { imported, skippedStale };
    }

    const current = getLocalRestaurants();
    const bySlug = new Map(current.map((r) => [r.slug, r]));
    for (const item of validated) {
      const existing = bySlug.get(item.slug);
      if (existing && item.updated_at && new Date(existing.updated_at) > new Date(item.updated_at)) {
        skippedStale += 1;
        continue;
      }
      const total_score = calculateWeightedScore(item);
      const now = new Date().toISOString();
      bySlug.set(item.slug, {
        id: existing?.id || `local-${item.slug}`,
        ...item,
        total_score,
        version: (existing?.version || 0) + 1,
        sync_source: 'dashboard',
        created_at: existing?.created_at || now,
        updated_at: item.updated_at || now,
      });
      imported += 1;
    }
    saveLocalRestaurants(sortRestaurantsByRank([...bySlug.values()]));
    return { imported, skippedStale };
  },

  exportToJson(restaurants: Restaurant[]): string {
    const clean = restaurants.map(({ id: _id, total_score: _t, version: _v, created_at: _c, sync_source: _s, ...rest }) => rest);
    return JSON.stringify(clean, null, 2);
  },
};
