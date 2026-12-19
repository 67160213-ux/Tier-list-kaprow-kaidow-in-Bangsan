# My Krapao Journey — Architecture, UI/UX & Database Design

## 1. Project Overview
**My Krapao Journey** คือเว็บแอปพลิเคชัน **Personal Food Diary & Restaurant Ranking** สำหรับเจ้าของเว็บไซต์ใช้บันทึกประสบการณ์การรับประทาน **ข้าวกะเพราหมูกรอบไข่ดาว** ส่วนตัว เก็บภาพอาหาร ราคา วันที่ไปกิน พิกัด GPS บันทึกความประทับใจ และคำนวณคะแนนถ่วงน้ำหนัก 7 หมวดอัตโนมัติ

- **Private Owner-Curated System**: เจ้าของเว็บไซต์ (Admin) เท่านั้นที่สามารถเพิ่ม แก้ไข ลบ อัปโหลดรูป และให้คะแนนได้
- **Visitor Experience**: ผู้เยี่ยมชมทั่วไปสามารถดูอันดับ ดูคะแนนรายหมวด อ่านไดอารี่ ดูแผนที่ ค้นหา และกรองร้านอาหารได้แบบ Read-only (ไม่มีระบบสมัครสมาชิก, Public Review, Voting หรือ Comment)

---

## 2. Phase 1: Requirement Analysis

| ด้าน | ข้อกำหนด | แนวทาง implementation |
|---|---|---|
| **User Roles** | Admin (Full CRUD, Auth, Upload, Import/Export) / Visitor (Read-only) | Supabase Auth (Email/Password) + PostgreSQL Row Level Security (RLS) |
| **Scoring System** | 7 หมวดรวม 100%: กะเพรา 25%, หมูกรอบ 25%, ไข่ดาว 15%, ข้าว 10%, ความเข้ากัน 10%, ปริมาณ/คุ้มค่า 10%, สะอาด/บริการ 5% | PostgreSQL `GENERATED ALWAYS AS ... STORED` + TypeScript `calculateWeightedScore()` |
| **Pages & Features** | Homepage, My Ranking, Food Diary, Restaurant Detail, My Map, Best of the Best, Search & Filter, Admin Dashboard | React 18 + React Router (HashRouter for GitHub Pages) |
| **Map & GPS** | แสดงหมุดร้านบนแผนที่ + พิกัด GPS | Leaflet + OpenStreetMap + ลิงก์เปิดนำทาง Google Maps |
| **Data Management** | 1) Admin Dashboard 2) JSON in GitHub + GitHub Actions Sync | `data/restaurants.json` + `scripts/sync-restaurants.ts` พร้อม Stale-Overwrite Guard |
| **Hosting & CI/CD** | GitHub Pages + GitHub Actions (ห้ามใช้ Vercel) | `.github/workflows/deploy.yml` & `.github/workflows/sync-data.yml` |

---

## 3. Phase 2: System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (GitHub Pages / React + Vite + TypeScript + Tailwind)"]
        VisitorUI["Visitor Pages: Home, My Ranking, Food Diary, Detail, My Map, Best of the Best"]
        AdminUI["Admin Dashboard: Login, CRUD Form, 7-Axis Scorer, Image Upload, JSON Import/Export"]
        DemoFallback["Demo Fallback Layer (เมื่อยังไม่เชื่อมต่อ Supabase)"]
    end

    subgraph Supabase["Supabase Backend (PostgreSQL + Auth + Storage + RLS)"]
        Auth["Supabase Auth (Admin JWT)"]
        PG[("PostgreSQL + RLS Policies\nrestaurants | restaurant_visits | sync_logs")]
        Storage[("Supabase Storage\nBucket: krapao-photos")]
    end

    subgraph GitHubAutomation["GitHub Repository & Actions"]
        RepoJSON["data/restaurants.json"]
        SyncWF["GitHub Actions: sync-data.yml\n(Uses SUPABASE_SERVICE_ROLE_KEY Secret)"]
        DeployWF["GitHub Actions: deploy.yml\n(Test -> Build -> GitHub Pages)"]
    end

    VisitorUI -->|"Anon Key (SELECT Only via RLS)"| PG
    AdminUI -->|"Email/Password Sign-In"| Auth
    Auth -->|"Authenticated Admin JWT"| PG
    Auth -->|"Authenticated Upload"| Storage
    VisitorUI -.->|"Fallback if env unconfigured"| DemoFallback

    RepoJSON -->|"Push to main"| SyncWF
    SyncWF -->|"Zod Validate + Timestamp Guard + Upsert"| PG
    DeployWF -->|"Build static dist/"| Client
```

---

## 4. Phase 3: UI/UX Design (Premium Food Ranking)
- **Visual Direction**: **Warm Obsidian & Saffron Gold** (`#0C0A09` stone-950 background, `#171412` warm card surfaces, `#F59E0B` amber/saffron gold accents, `#EA580C` chili-orange highlights) เพื่อขับเน้นสีสันของหมูกรอบสีทองและไข่ดาวให้ดูน่ารับประทานระดับนิตยสารอาหาร
- **Typography**: `Playfair Display` / `Prompt` สำหรับหัวข้อระดับพรีเมียม และ `Sarabun` สำหรับเนื้อหาภาษาไทยที่อ่านสบายตา
- **Mobile-first Responsive**:
  - การ์ดอาหารขนาดใหญ่พร้อมภาพสัดส่วน `16:10`
  - แถบ Bottom Navigation บนมือถือเข้าถึง Ranking, Diary, Map, Best of Best และ Admin ได้ด้วยนิ้วโป้ง
  - แสดงคะแนนรวมเด่นชัดใน Badge ทรงเหรียญรางวัลพร้อม Breakdown 7 หมวด

---

## 5. Phase 4: Database ER Diagram

```mermaid
erDiagram
    restaurants ||--o{ restaurant_visits : "has_visit_logs"

    restaurants {
        uuid id PK
        text slug UK "Deterministic key for GitHub JSON sync"
        text name "NOT NULL"
        text area_zone "เช่น บางแสน, อ่างศิลา, กรุงเทพฯ"
        text address
        numeric latitude
        numeric longitude
        integer price_thb "ราคา (บาท)"
        text cover_image_url
        text[] gallery_urls
        date visited_date "วันที่ไปกินล่าสุด"
        text notes "ความประทับใจส่วนตัว"
        numeric score_krapao "0..10 (25%)"
        numeric score_crispy_pork "0..10 (25%)"
        numeric score_fried_egg "0..10 (15%)"
        numeric score_rice "0..10 (10%)"
        numeric score_harmony "0..10 (10%)"
        numeric score_value "0..10 (10%)"
        numeric score_cleanliness "0..10 (5%)"
        numeric total_score "GENERATED STORED Weighted Avg"
        boolean is_favorite
        boolean is_demo "TRUE for sample demo entries"
        integer version "Auto-incremented on update"
        text sync_source "dashboard | github_sync"
        timestamptz created_at
        timestamptz updated_at
    }

    restaurant_visits {
        uuid id PK
        uuid restaurant_id FK
        date visit_date "NOT NULL"
        integer price_thb
        text dish_ordered
        text notes
        text photo_url
        timestamptz created_at
    }

    sync_logs {
        uuid id PK
        text commit_sha
        text status "success | partial | failed"
        integer inserted_count
        integer updated_count
        integer skipped_stale_count
        jsonb details
        timestamptz created_at
    }
```

---

## 6. Project Folder Structure

```text
kaprow_kaidow_in_bangsan/
├── .github/
│   └── workflows/
│       ├── deploy.yml                  # Test, Typecheck, Build & Deploy to GitHub Pages
│       └── sync-data.yml               # Sync data/restaurants.json -> Supabase via Secrets
├── data/
│   └── restaurants.json                # Version-controlled JSON dataset (for GitHub Sync)
├── docs/
│   ├── 01-ARCHITECTURE-AND-DESIGN.md   # Architecture, UI/UX, ERD, Folder Structure
│   └── 02-SETUP-AND-DEPLOY-GUIDE.md    # Supabase, GitHub Secrets, Pages, Testing, FAQ, Checklist
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── public/404.html                 # GitHub Pages SPA fallback
│   └── src/
│       ├── data/demoData.ts            # Clearly labeled [DEMO] fallback dataset
│       ├── lib/
│       │   ├── supabase.ts             # Supabase client (Anon key only)
│       │   └── dataService.ts          # CRUD, Auth, Storage upload, JSON Import/Export
│       ├── utils/
│       │   ├── scoring.ts              # Official 7-category weighted average calculator
│       │   └── validation.ts           # Zod schemas for restaurant & JSON import
│       ├── types/index.ts              # TypeScript domain interfaces
│       ├── components/
│       │   ├── Layout.tsx              # Premium navigation & mobile bar
│       │   ├── RestaurantCard.tsx      # Food-focused card with score medal
│       │   ├── ScoreBreakdown.tsx      # 7-category visual score bars
│       │   └── KrapaoMap.tsx           # Leaflet + OpenStreetMap interactive map
│       ├── pages/
│       │   ├── HomePage.tsx            # Hero, latest diary, top ranked highlights
│       │   ├── RankingPage.tsx         # My Ranking + Search & Filter
│       │   ├── DiaryPage.tsx           # Food Diary timeline by visited_date
│       │   ├── DetailPage.tsx          # Full review, 7-axis breakdown, gallery, mini map
│       │   ├── MapPage.tsx             # Fullscreen My Map
│       │   ├── BestOfBestPage.tsx      # Category champions (Best Krapao, Crispy Pork, Egg, etc.)
│       │   └── AdminPage.tsx           # Auth Login, CRUD, Image Upload, GPS, JSON Import/Export
│       └── tests/
│           └── scoring-and-sync.test.ts # Automated Vitest suite
├── scripts/
│   ├── sync-restaurants.ts             # GitHub Actions Sync script with stale-overwrite guard
│   └── package.json                    # Dependencies for CI sync script
├── supabase/
│   └── schema.sql                      # Complete PostgreSQL schema, triggers, RLS, Storage
└── README.md
```
