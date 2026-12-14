-- ============================================================================
-- BANGSAEN KRAPAO TIER LIST + NONG KROK AI AGENT
-- Complete Supabase PostgreSQL Schema (7 Tables, Indexes, Triggers, RLS, Storage)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABLE: admin_users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(120) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'editor')),
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. TABLE: restaurants
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.restaurants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    storefront_image_url TEXT NOT NULL DEFAULT '',
    food_image_url TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL,
    latitude NUMERIC(10, 7) CHECK (latitude IS NULL OR (latitude BETWEEN -90 AND 90)),
    longitude NUMERIC(10, 7) CHECK (longitude IS NULL OR (longitude BETWEEN -180 AND 180)),
    google_maps_url TEXT NOT NULL DEFAULT '',
    price_min INTEGER CHECK (price_min IS NULL OR price_min >= 0),
    price_max INTEGER CHECK (price_max IS NULL OR (price_max >= 0 AND (price_min IS NULL OR price_max >= price_min))),
    price_range VARCHAR(80) NOT NULL,
    opening_hours VARCHAR(150),
    tier VARCHAR(16) NOT NULL DEFAULT 'UNRANKED' CHECK (tier IN ('S', 'A', 'B', 'C', 'D', 'UNRANKED')),
    rank_order INTEGER NOT NULL DEFAULT 0 CHECK (rank_order >= 0),
    visited_date DATE,
    personal_notes TEXT NOT NULL DEFAULT '',
    data_source TEXT NOT NULL,
    is_verified_fact BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restaurants_name ON public.restaurants (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_restaurants_tier_rank ON public.restaurants (tier, rank_order);
CREATE INDEX IF NOT EXISTS idx_restaurants_status ON public.restaurants (status);
CREATE INDEX IF NOT EXISTS idx_restaurants_coords ON public.restaurants (latitude, longitude);

-- ----------------------------------------------------------------------------
-- 3. TABLE: restaurant_scores
-- Official Formula: (Krapao * 0.30) + (Crispy Pork * 0.30) + (Fried Egg * 0.25) + (Value * 0.15)
-- Rule: AI cannot invent scores; scored_by must be owner or authorized source
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.restaurant_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL UNIQUE REFERENCES public.restaurants(id) ON DELETE CASCADE,
    krapao_score NUMERIC(4, 2) CHECK (krapao_score IS NULL OR (krapao_score >= 0 AND krapao_score <= 10)),
    crispy_pork_score NUMERIC(4, 2) CHECK (crispy_pork_score IS NULL OR (crispy_pork_score >= 0 AND crispy_pork_score <= 10)),
    fried_egg_score NUMERIC(4, 2) CHECK (fried_egg_score IS NULL OR (fried_egg_score >= 0 AND fried_egg_score <= 10)),
    value_score NUMERIC(4, 2) CHECK (value_score IS NULL OR (value_score >= 0 AND value_score <= 10)),
    total_score NUMERIC(4, 2) GENERATED ALWAYS AS (
        CASE
            WHEN krapao_score IS NOT NULL
             AND crispy_pork_score IS NOT NULL
             AND fried_egg_score IS NOT NULL
             AND value_score IS NOT NULL
            THEN ROUND(
                (krapao_score * 0.30) +
                (crispy_pork_score * 0.30) +
                (fried_egg_score * 0.25) +
                (value_score * 0.15),
                2
            )
            ELSE NULL
        END
    ) STORED,
    scored_by VARCHAR(60) NOT NULL DEFAULT 'owner' CHECK (scored_by IN ('owner', 'owner_authorized_external')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restaurant_scores_total ON public.restaurant_scores (total_score DESC NULLS LAST);

-- ----------------------------------------------------------------------------
-- 4. TABLE: tier_rankings (Audit & Undo History of Tier Board)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tier_rankings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    previous_tier VARCHAR(16) CHECK (previous_tier IS NULL OR previous_tier IN ('S', 'A', 'B', 'C', 'D', 'UNRANKED')),
    new_tier VARCHAR(16) NOT NULL CHECK (new_tier IN ('S', 'A', 'B', 'C', 'D', 'UNRANKED')),
    rank_order INTEGER NOT NULL DEFAULT 0,
    changed_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
    change_source VARCHAR(30) NOT NULL DEFAULT 'board_ui' CHECK (change_source IN ('board_ui', 'nong-krok', 'admin')),
    reason TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tier_rankings_restaurant ON public.tier_rankings (restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tier_rankings_created ON public.tier_rankings (created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. TABLE: restaurant_images (Supabase Storage References)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.restaurant_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    image_type VARCHAR(20) NOT NULL CHECK (image_type IN ('storefront', 'food', 'menu')),
    image_url TEXT NOT NULL,
    storage_path TEXT,
    source_attribution TEXT NOT NULL DEFAULT '',
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_restaurant_images_rest ON public.restaurant_images (restaurant_id);

-- ----------------------------------------------------------------------------
-- 6. TABLE: agent_logs (Immutable Audit Log for Nong Krok)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agent_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id VARCHAR(120) NOT NULL,
    agent_name VARCHAR(60) NOT NULL DEFAULT 'nong-krok',
    action_type VARCHAR(60) NOT NULL,
    tool_name VARCHAR(80) NOT NULL,
    input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    output_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'blocked', 'error')),
    message TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_logs_session ON public.agent_logs (session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_logs_created ON public.agent_logs (created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. TABLE: agent_pending_actions (Draft Approval Queue for Website Owner)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agent_pending_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL,
    session_id VARCHAR(120) NOT NULL,
    action_type VARCHAR(40) NOT NULL CHECK (action_type IN ('CREATE_DRAFT', 'PUBLISH', 'UPDATE')),
    proposed_payload JSONB NOT NULL,
    fact_vs_inferred JSONB NOT NULL DEFAULT '{"verified_facts":[],"inferred_or_missing":[]}'::jsonb,
    data_source TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewed_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
    review_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_agent_pending_status ON public.agent_pending_actions (status, created_at DESC);

-- ----------------------------------------------------------------------------
-- AUTOMATIC updated_at TRIGGER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_restaurants_updated_at ON public.restaurants;
CREATE TRIGGER trg_restaurants_updated_at
BEFORE UPDATE ON public.restaurants
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_restaurant_scores_updated_at ON public.restaurant_scores;
CREATE TRIGGER trg_restaurant_scores_updated_at
BEFORE UPDATE ON public.restaurant_scores
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Public visitors can ONLY SELECT published restaurants, scores, images, and tier history.
-- All writes & admin tables are restricted to Backend Service Role / authenticated admins.
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tier_rankings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_pending_actions ENABLE ROW LEVEL SECURITY;

-- Public Read Policies
CREATE POLICY "Public can view published restaurants"
    ON public.restaurants FOR SELECT
    USING (status = 'published');

CREATE POLICY "Public can view scores of published restaurants"
    ON public.restaurant_scores FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.restaurants r
            WHERE r.id = restaurant_scores.restaurant_id AND r.status = 'published'
        )
    );

CREATE POLICY "Public can view images of published restaurants"
    ON public.restaurant_images FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.restaurants r
            WHERE r.id = restaurant_images.restaurant_id AND r.status = 'published'
        )
    );

CREATE POLICY "Public can view tier ranking history"
    ON public.tier_rankings FOR SELECT
    USING (TRUE);

-- Service Role (Backend API) automatically bypasses RLS in Supabase,
-- while direct anon client writes are completely blocked by default deny.

-- ----------------------------------------------------------------------------
-- SUPABASE STORAGE BUCKET FOR RESTAURANT PHOTOS
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('restaurant-photos', 'restaurant-photos', TRUE)
ON CONFLICT (id) DO NOTHING;
