-- ============================================================================
-- MY KRAPAO JOURNEY — SUPABASE POSTGRESQL SCHEMA
-- Personal Food Diary & Restaurant Ranking System
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABLE: restaurants
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.restaurants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
    area_zone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    latitude NUMERIC(10, 7) CHECK (latitude IS NULL OR (latitude BETWEEN -90 AND 90)),
    longitude NUMERIC(10, 7) CHECK (longitude IS NULL OR (longitude BETWEEN -180 AND 180)),
    price_thb INTEGER CHECK (price_thb IS NULL OR price_thb >= 0),
    cover_image_url TEXT NOT NULL DEFAULT '',
    gallery_urls TEXT[] NOT NULL DEFAULT '{}',
    visited_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT NOT NULL DEFAULT '',

    -- 7 Scoring Categories (0.00 - 10.00)
    score_krapao NUMERIC(4, 2) NOT NULL CHECK (score_krapao BETWEEN 0 AND 10),
    score_crispy_pork NUMERIC(4, 2) NOT NULL CHECK (score_crispy_pork BETWEEN 0 AND 10),
    score_fried_egg NUMERIC(4, 2) NOT NULL CHECK (score_fried_egg BETWEEN 0 AND 10),
    score_rice NUMERIC(4, 2) NOT NULL CHECK (score_rice BETWEEN 0 AND 10),
    score_harmony NUMERIC(4, 2) NOT NULL CHECK (score_harmony BETWEEN 0 AND 10),
    score_value NUMERIC(4, 2) NOT NULL CHECK (score_value BETWEEN 0 AND 10),
    score_cleanliness NUMERIC(4, 2) NOT NULL CHECK (score_cleanliness BETWEEN 0 AND 10),

    -- Automatic Weighted Average:
    -- 25% + 25% + 15% + 10% + 10% + 10% + 5% = 100%
    total_score NUMERIC(4, 2) GENERATED ALWAYS AS (
        ROUND(
            (score_krapao * 0.25) +
            (score_crispy_pork * 0.25) +
            (score_fried_egg * 0.15) +
            (score_rice * 0.10) +
            (score_harmony * 0.10) +
            (score_value * 0.10) +
            (score_cleanliness * 0.05),
            2
        )
    ) STORED,

    is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    version INTEGER NOT NULL DEFAULT 1,
    sync_source TEXT NOT NULL DEFAULT 'dashboard' CHECK (sync_source IN ('dashboard', 'github_sync')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restaurants_total_score ON public.restaurants (total_score DESC);
CREATE INDEX IF NOT EXISTS idx_restaurants_visited_date ON public.restaurants (visited_date DESC);
CREATE INDEX IF NOT EXISTS idx_restaurants_slug ON public.restaurants (slug);

-- ----------------------------------------------------------------------------
-- 2. TABLE: restaurant_visits (Food Diary Visit History per Restaurant)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.restaurant_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    price_thb INTEGER CHECK (price_thb IS NULL OR price_thb >= 0),
    dish_ordered TEXT NOT NULL DEFAULT 'ข้าวกะเพราหมูกรอบไข่ดาว',
    notes TEXT NOT NULL DEFAULT '',
    photo_url TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restaurant_visits_rest_date
    ON public.restaurant_visits (restaurant_id, visit_date DESC);

-- ----------------------------------------------------------------------------
-- 3. TABLE: sync_logs (GitHub Actions JSON Sync Audit Trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sync_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    commit_sha TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL CHECK (status IN ('success', 'partial', 'failed')),
    inserted_count INTEGER NOT NULL DEFAULT 0,
    updated_count INTEGER NOT NULL DEFAULT 0,
    skipped_stale_count INTEGER NOT NULL DEFAULT 0,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. TRIGGERS: Auto-update updated_at & increment version
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_restaurant_update()
RETURNS TRIGGER AS $$
BEGIN
    -- Respect explicit updated_at only when coming from github_sync if newer,
    -- otherwise stamp NOW() for dashboard edits.
    IF NEW.sync_source = 'dashboard' THEN
        NEW.updated_at = NOW();
    END IF;
    NEW.version = OLD.version + 1;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_restaurants_before_update ON public.restaurants;
CREATE TRIGGER trg_restaurants_before_update
BEFORE UPDATE ON public.restaurants
FOR EACH ROW EXECUTE FUNCTION public.handle_restaurant_update();

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS)
-- Visitor = Read-Only (SELECT)
-- Admin = Authenticated Supabase User ONLY (Full CRUD)
-- ----------------------------------------------------------------------------
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;

-- Public Read-Only Policies
DROP POLICY IF EXISTS "Visitors can view restaurants" ON public.restaurants;
CREATE POLICY "Visitors can view restaurants"
    ON public.restaurants FOR SELECT
    TO anon, authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "Visitors can view restaurant visits" ON public.restaurant_visits;
CREATE POLICY "Visitors can view restaurant visits"
    ON public.restaurant_visits FOR SELECT
    TO anon, authenticated
    USING (TRUE);

-- Admin Write Policies (Requires authenticated Supabase Auth session)
-- For a single-owner personal site, disable public signups in Supabase Auth Settings!
DROP POLICY IF EXISTS "Admin can insert restaurants" ON public.restaurants;
CREATE POLICY "Admin can insert restaurants"
    ON public.restaurants FOR INSERT
    TO authenticated
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Admin can update restaurants" ON public.restaurants;
CREATE POLICY "Admin can update restaurants"
    ON public.restaurants FOR UPDATE
    TO authenticated
    USING (TRUE)
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Admin can delete restaurants" ON public.restaurants;
CREATE POLICY "Admin can delete restaurants"
    ON public.restaurants FOR DELETE
    TO authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "Admin can manage visits" ON public.restaurant_visits;
CREATE POLICY "Admin can manage visits"
    ON public.restaurant_visits FOR ALL
    TO authenticated
    USING (TRUE)
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Admin can view sync logs" ON public.sync_logs;
CREATE POLICY "Admin can view sync logs"
    ON public.sync_logs FOR SELECT
    TO authenticated
    USING (TRUE);

-- ----------------------------------------------------------------------------
-- 6. SUPABASE STORAGE BUCKET: krapao-photos
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('krapao-photos', 'krapao-photos', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view krapao photos" ON storage.objects;
CREATE POLICY "Public can view krapao photos"
    ON storage.objects FOR SELECT
    TO public
    USING (bucket_id = 'krapao-photos');

DROP POLICY IF EXISTS "Admin can upload krapao photos" ON storage.objects;
CREATE POLICY "Admin can upload krapao photos"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (bucket_id = 'krapao-photos');

DROP POLICY IF EXISTS "Admin can update krapao photos" ON storage.objects;
CREATE POLICY "Admin can update krapao photos"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (bucket_id = 'krapao-photos');

DROP POLICY IF EXISTS "Admin can delete krapao photos" ON storage.objects;
CREATE POLICY "Admin can delete krapao photos"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (bucket_id = 'krapao-photos');
