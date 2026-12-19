import { z } from 'zod';

const scoreField = z.number().min(0, 'คะแนนต้องไม่ต่ำกว่า 0').max(10, 'คะแนนต้องไม่เกิน 10');

export const RestaurantImportItemSchema = z.object({
  slug: z.string().min(2).max(120),
  name: z.string().min(2, 'ชื่อร้านต้องมีอย่างน้อย 2 ตัวอักษร').max(200),
  area_zone: z.string().max(120).default(''),
  address: z.string().max(400).default(''),
  latitude: z.number().min(-90).max(90).nullable().default(null),
  longitude: z.number().min(-180).max(180).nullable().default(null),
  price_thb: z.number().int().min(0).max(10000).nullable().default(null),
  cover_image_url: z.string().max(1000).default(''),
  gallery_urls: z.array(z.string()).default([]),
  visited_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD'),
  notes: z.string().max(3000).default(''),
  score_krapao: scoreField,
  score_crispy_pork: scoreField,
  score_fried_egg: scoreField,
  score_rice: scoreField,
  score_harmony: scoreField,
  score_value: scoreField,
  score_cleanliness: scoreField,
  is_favorite: z.boolean().default(false),
  is_demo: z.boolean().default(false),
  updated_at: z.string().optional(),
});

export const RestaurantImportArraySchema = z.array(RestaurantImportItemSchema);

export type ValidatedRestaurantImport = z.infer<typeof RestaurantImportItemSchema>;
