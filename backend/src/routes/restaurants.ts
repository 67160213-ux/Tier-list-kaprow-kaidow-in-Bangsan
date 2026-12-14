import { Router } from 'express';
import { z } from 'zod';
import { DatabaseRepository, TierLevel } from '../db/repository.js';
import { requireAdminAuth } from '../middleware/auth.js';
import { findDuplicateRestaurants } from '../utils/duplicateCheck.js';

const TierEnum = z.enum(['S', 'A', 'B', 'C', 'D', 'UNRANKED']);

const RestaurantBodySchema = z.object({
  name: z.string().min(2).max(255),
  storefront_image_url: z.string().url().or(z.literal('')).optional(),
  food_image_url: z.string().url().or(z.literal('')).optional(),
  address: z.string().min(3).max(500),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  google_maps_url: z.string().max(1000).optional(),
  price_min: z.number().int().min(0).nullable().optional(),
  price_max: z.number().int().min(0).nullable().optional(),
  price_range: z.string().min(1).max(80),
  opening_hours: z.string().max(150).nullable().optional(),
  tier: TierEnum.optional(),
  rank_order: z.number().int().min(0).optional(),
  visited_date: z.string().nullable().optional(),
  personal_notes: z.string().max(2000).optional(),
  data_source: z.string().min(2).max(400),
  is_verified_fact: z.boolean().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  scores: z
    .object({
      krapao_score: z.number().min(0).max(10).nullable(),
      crispy_pork_score: z.number().min(0).max(10).nullable(),
      fried_egg_score: z.number().min(0).max(10).nullable(),
      value_score: z.number().min(0).max(10).nullable(),
    })
    .optional(),
});

export function createRestaurantsRouter(repo: DatabaseRepository): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    try {
      const includeDrafts = req.query.includeDrafts === 'true';
      const tier = req.query.tier as TierLevel | undefined;
      const query = req.query.q as string | undefined;

      const restaurants = await repo.listRestaurants({ includeDrafts, tier, query });
      const latest =
        restaurants.reduce(
          (max, r) => (r.updated_at > max ? r.updated_at : max),
          ''
        ) || new Date().toISOString();

      res.json({ restaurants, lastUpdated: latest });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.get('/:id', async (req, res) => {
    try {
      const restaurant = await repo.getRestaurantById(req.params.id);
      if (!restaurant) {
        res.status(404).json({ error: 'ไม่พบร้านอาหารที่ระบุ' });
        return;
      }
      const history = await repo.listTierHistory(restaurant.id);
      res.json({ restaurant, history });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/', requireAdminAuth, async (req, res) => {
    const parsed = RestaurantBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'ข้อมูลไม่ถูกต้อง' });
      return;
    }

    try {
      const allExisting = await repo.listRestaurants({ includeDrafts: true });
      const dup = findDuplicateRestaurants(
        {
          name: parsed.data.name,
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
        },
        allExisting
      );

      if (dup.isDuplicate) {
        res.status(409).json({
          error: `พบร้านซ้ำในระบบ: ${dup.matches[0].name} (${dup.matches[0].reason})`,
          matches: dup.matches,
        });
        return;
      }

      const restaurant = await repo.createRestaurant({
        ...parsed.data,
        status: parsed.data.status || 'published',
        scores: parsed.data.scores
          ? { ...parsed.data.scores, scored_by: 'owner' }
          : undefined,
      });

      res.status(201).json({ restaurant });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.put('/:id', requireAdminAuth, async (req, res) => {
    const parsed = RestaurantBodySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'ข้อมูลไม่ถูกต้อง' });
      return;
    }

    try {
      const restaurant = await repo.updateRestaurant(
        req.params.id,
        {
          ...parsed.data,
          scores: parsed.data.scores
            ? { ...parsed.data.scores, scored_by: 'owner' }
            : undefined,
        },
        'admin'
      );
      res.json({ restaurant });
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  router.delete('/:id', requireAdminAuth, async (req, res) => {
    try {
      const ok = await repo.deleteRestaurant(req.params.id);
      if (!ok) {
        res.status(404).json({ error: 'ไม่พบร้านที่ต้องการลบ' });
        return;
      }
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/:id/images', requireAdminAuth, async (req, res) => {
    const ImgSchema = z.object({
      image_type: z.enum(['storefront', 'food', 'menu']),
      image_url: z.string().url(),
      source_attribution: z.string().min(2),
      is_primary: z.boolean().default(true),
    });
    const parsed = ImgSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'ข้อมูลรูปภาพไม่ถูกต้อง ต้องระบุแหล่งที่มารูปภาพ' });
      return;
    }
    try {
      const image = await repo.addRestaurantImage(req.params.id, {
        ...parsed.data,
        storage_path: null,
      });
      res.status(201).json({ image });
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  return router;
}
