import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const scoreField = z.number().min(0).max(10);

const SyncItemSchema = z.object({
  slug: z.string().min(2).max(120),
  name: z.string().min(2).max(200),
  area_zone: z.string().max(120).default(''),
  address: z.string().max(400).default(''),
  latitude: z.number().min(-90).max(90).nullable().default(null),
  longitude: z.number().min(-180).max(180).nullable().default(null),
  price_thb: z.number().int().min(0).nullable().default(null),
  cover_image_url: z.string().max(1000).default(''),
  gallery_urls: z.array(z.string()).default([]),
  visited_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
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
  updated_at: z.string().datetime(),
});

const SyncFileSchema = z.array(SyncItemSchema);

export function shouldSkipStaleRecord(
  dbUpdatedAtIso: string | undefined,
  jsonUpdatedAtIso: string,
  forceSync: boolean
): boolean {
  if (forceSync || !dbUpdatedAtIso) return false;
  return new Date(dbUpdatedAtIso).getTime() > new Date(jsonUpdatedAtIso).getTime();
}

async function main() {
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const forceSync = process.env.FORCE_SYNC === 'true';
  const commitSha = process.env.GITHUB_SHA || 'local-manual-run';

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables');
  }

  const jsonPath = path.resolve(process.cwd(), '..', 'data', 'restaurants.json');
  const raw = fs.readFileSync(jsonPath, 'utf-8');
  const items = SyncFileSchema.parse(JSON.parse(raw));

  // Verify unique slugs before touching DB
  const slugSet = new Set<string>();
  for (const item of items) {
    if (slugSet.has(item.slug)) {
      throw new Error(`Duplicate slug detected in restaurants.json: "${item.slug}"`);
    }
    slugSet.add(item.slug);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: existingRows, error: fetchErr } = await supabase
    .from('restaurants')
    .select('slug, updated_at');

  if (fetchErr) throw new Error(fetchErr.message);

  const dbMap = new Map(
    (existingRows || []).map((r: { slug: string; updated_at: string }) => [r.slug, r.updated_at])
  );

  let insertedCount = 0;
  let updatedCount = 0;
  let skippedStaleCount = 0;
  const skippedSlugs: string[] = [];

  for (const item of items) {
    const dbUpdatedAt = dbMap.get(item.slug);
    if (shouldSkipStaleRecord(dbUpdatedAt, item.updated_at, forceSync)) {
      skippedStaleCount += 1;
      skippedSlugs.push(item.slug);
      console.warn(
        `[SKIP STALE] "${item.slug}" — DB updated_at (${dbUpdatedAt}) is newer than JSON (${item.updated_at})`
      );
      continue;
    }

    const { error: upsertErr } = await supabase.from('restaurants').upsert(
      {
        ...item,
        sync_source: 'github_sync',
      },
      { onConflict: 'slug' }
    );

    if (upsertErr) {
      throw new Error(`Failed syncing "${item.slug}": ${upsertErr.message}`);
    }

    if (dbUpdatedAt) updatedCount += 1;
    else insertedCount += 1;
  }

  await supabase.from('sync_logs').insert({
    commit_sha: commitSha,
    status: skippedStaleCount > 0 ? 'partial' : 'success',
    inserted_count: insertedCount,
    updated_count: updatedCount,
    skipped_stale_count: skippedStaleCount,
    details: { skippedSlugs, forceSync },
  });

  console.log(
    `Sync complete: inserted=${insertedCount}, updated=${updatedCount}, skipped_stale=${skippedStaleCount}`
  );
}

main().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
