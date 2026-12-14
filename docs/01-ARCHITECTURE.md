# Phase 1: System Architecture, Data Flow, Database ERD & UI/UX Specification

## 1. System Overview
**Bangsaen Krapao Tier List** (บอร์ดจัดอันดับข้าวกะเพราหมูกรอบไข่ดาวบางแสน) คือเว็บแอปพลิเคชันแบบ Full-stack สำหรับรวบรวม จัดอันดับ รีวิวคะแนนเชิงลึก และแสดงพิกัดแผนที่ของร้านข้าวกะเพราหมูกรอบไข่ดาวในโซนบางแสน–ม.บูรพา จังหวัดชลบุรี พร้อมผู้ช่วย AI อัจฉริยะ **"น้องกรอก" (`nong-krok`)** ที่เชื่อมต่อผ่านสถาปัตยกรรม **OpenBot Agent** และ **Node.js REST API** โดยไม่เข้าถึงฐานข้อมูลโดยตรง

---

## 2. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend Layer (GitHub Pages / Vite + React + TS)"]
        UI_Home["1. Home & Highlights"]
        UI_Board["2. Tier List Board (@dnd-kit + PNG/CSV Export)"]
        UI_Dir["3. Restaurant Directory & 4. Detail"]
        UI_Map["5. Restaurant Map (Leaflet + OpenStreetMap)"]
        UI_Add["6. Add / Edit Restaurant Form"]
        UI_Chat["7. AI Assistant - น้องกรอก Chat UI"]
        UI_Admin["8. Admin Dashboard & 9. Settings"]
    end

    subgraph OpenBotLayer["AI & OpenBot Layer"]
        OpenBot["OpenBot Runtime (Agent: nong-krok)"]
        SysPrompt["Separated System Prompt (nong-krok.system.md)"]
        LLMAdapter["Multi-LLM Provider Adapter (Gemini / OpenAI / OpenRouter / Rule Engine)"]
        OSM["OpenStreetMap Nominatim Geo-Search (Bangsaen Area)"]
    end

    subgraph Backend["Backend API Layer (Node.js + Express + TypeScript + Zod)"]
        AuthMW["Security Middleware (Admin Auth, OpenBot Key, Rate Limit, Input Validation)"]
        RestRoutes["REST API (/api/restaurants, /api/tiers, /api/admin)"]
        ToolGateway["OpenBot Tool Gateway (/api/openbot/tools/:toolName & /api/agent/chat)"]
        ScoreEngine["Official Scoring Engine (30% / 30% / 25% / 15%)"]
        DupEngine["Duplicate Detector (Normalized Name + Haversine Distance)"]
    end

    subgraph DataLayer["Persistence Layer (Supabase Cloud / Local Fallback)"]
        PG[("Supabase PostgreSQL + RLS (7 Tables)")]
        Storage[("Supabase Storage (Restaurant & Food Photos)")]
    end

    Client <-->|"HTTPS JSON REST"| AuthMW
    UI_Chat <-->|"Natural Language"| ToolGateway
    OpenBot <-->|"Tool Execution & Context"| ToolGateway
    SysPrompt --> OpenBot
    ToolGateway <--> LLMAdapter
    ToolGateway <-->|"Verified Geo Lookup"| OSM
    AuthMW --> RestRoutes
    AuthMW --> ToolGateway
    RestRoutes --> ScoreEngine
    ToolGateway --> ScoreEngine
    ToolGateway --> DupEngine
    RestRoutes <--> PG
    RestRoutes <--> Storage
    ToolGateway <--> PG
```

---

## 3. Data Flow Diagrams (DFD)

### 3.1 AI Agent "น้องกรอก" Restaurant Discovery & Safe Draft Workflow
```mermaid
sequenceDiagram
    actor User as ผู้ใช้ / เจ้าของเว็บ
    participant UI as Chat UI / OpenBot
    participant API as Backend API & Nong Krok Engine
    participant OSM as OpenStreetMap (Bangsaen)
    participant DB as Supabase PostgreSQL

    User->>UI: "น้องกรอก เพิ่มร้าน กะเพราหมูกรอบซอยสดใส ราคา 65 บาท ใกล้ ม.บูรพา"
    UI->>API: POST /api/agent/chat (message, sessionId)
    API->>API: Load System Prompt + Conversation Context
    API->>API: Tool: check_duplicate_restaurant(name, lat, lng)
    API->>DB: Query existing published & draft restaurants
    DB-->>API: No exact duplicate found
    API->>OSM: Lookup verified coordinates near Burapha Univ / Soi Sodsai
    OSM-->>API: Coordinates + Source Attribution (แยกข้อมูลจริง vs คาดการณ์)
    Note over API: ห้าม AI สร้างคะแนนเอง! (Scores = null จนกว่าเจ้าของจะให้)
    API->>API: Tool: create_restaurant_draft(...)
    API->>DB: INSERT restaurants (status='draft', is_published=false)
    API->>DB: INSERT agent_pending_actions (action_type='CREATE_DRAFT', status='pending')
    API->>DB: INSERT agent_logs (tool_name, input, output, actor='nong-krok')
    API-->>UI: สรุปข้อมูลร้าน (Draft) + แหล่งที่มา + แจ้งรอเจ้าของอนุมัติใน Admin Dashboard
    User->>API: Admin approves & inputs official scores -> publish_restaurant
    API->>DB: UPDATE restaurants (is_published=true), INSERT restaurant_scores, tier_rankings
```

### 3.2 Drag & Drop Tier Board & Undo Flow
```mermaid
sequenceDiagram
    actor User as ผู้ใช้ / Admin
    participant Board as Tier List Board (@dnd-kit)
    participant History as Undo Stack (Client + DB Snapshot)
    participant API as Backend REST API
    participant DB as Supabase PostgreSQL

    User->>Board: ลากการ์ดร้านจาก A Tier -> S Tier (หรือกดปุ่มย้ายบนมือถือ)
    Board->>History: Push previous board snapshot onto Undo stack
    Board->>Board: Optimistic UI update + timestamp
    User->>Board: คลิก "บันทึกอันดับ" (Save Rankings)
    Board->>API: PUT /api/tiers/rankings (items: [{restaurant_id, tier, rank_order}])
    API->>DB: Upsert tier_rankings + Update restaurants.tier + Audit Log
    DB-->>API: Saved timestamp
    API-->>Board: 200 OK (updatedAt)
```

---

## 4. Database Entity-Relationship Diagram (ERD)

ออกแบบครบทั้ง **7 ตารางหลัก** พร้อม Primary Key, Foreign Key, Unique Constraints, Check Constraints และ Indexes:

```mermaid
erDiagram
    admin_users ||--o{ tier_rankings : "recorded_by"
    admin_users ||--o{ agent_pending_actions : "reviewed_by"
    restaurants ||--|| restaurant_scores : "has_official_score"
    restaurants ||--o{ tier_rankings : "ranked_in_history"
    restaurants ||--o{ restaurant_images : "has_photos"
    restaurants ||--o{ agent_pending_actions : "target_restaurant"

    restaurants {
        uuid id PK
        varchar name "NOT NULL"
        text address
        numeric latitude
        numeric longitude
        text google_maps_url
        varchar price_range
        integer price_min
        integer price_max
        varchar opening_hours
        varchar tier "CHECK (S,A,B,C,D,UNRANKED)"
        integer rank_order
        date visited_date
        text personal_notes
        text data_source "NOT NULL"
        boolean is_verified_fact "DEFAULT true"
        varchar status "CHECK (draft,published,archived)"
        timestamptz created_at
        timestamptz updated_at
    }

    restaurant_scores {
        uuid id PK
        uuid restaurant_id FK "UNIQUE"
        numeric krapao_score "0..10 (30%)"
        numeric crispy_pork_score "0..10 (30%)"
        numeric fried_egg_score "0..10 (25%)"
        numeric value_score "0..10 (15%)"
        numeric total_score "GENERATED / AUTO CALCULATED"
        varchar scored_by "owner_only"
        timestamptz updated_at
    }

    tier_rankings {
        uuid id PK
        uuid restaurant_id FK
        varchar previous_tier
        varchar new_tier "CHECK (S,A,B,C,D,UNRANKED)"
        integer rank_order
        uuid changed_by FK "nullable"
        varchar change_source "board_ui | nong-krok | admin"
        text reason
        timestamptz created_at
    }

    restaurant_images {
        uuid id PK
        uuid restaurant_id FK
        varchar image_type "CHECK (storefront,food,menu)"
        text image_url "NOT NULL"
        text storage_path
        text source_attribution
        boolean is_primary
        timestamptz created_at
    }

    agent_logs {
        uuid id PK
        varchar session_id
        varchar agent_name "DEFAULT nong-krok"
        varchar action_type
        varchar tool_name
        jsonb input_payload
        jsonb output_payload
        varchar status "success | blocked | error"
        text message
        timestamptz created_at
    }

    agent_pending_actions {
        uuid id PK
        uuid restaurant_id FK "nullable"
        varchar session_id
        varchar action_type "CREATE_DRAFT | PUBLISH | UPDATE"
        jsonb proposed_payload
        jsonb fact_vs_inferred
        text data_source
        varchar status "CHECK (pending,approved,rejected)"
        uuid reviewed_by FK "nullable"
        text review_note
        timestamptz created_at
        timestamptz reviewed_at
    }

    admin_users {
        uuid id PK
        varchar email "UNIQUE NOT NULL"
        varchar display_name
        varchar role "CHECK (owner,editor)"
        text password_hash
        boolean is_active
        timestamptz last_login_at
        timestamptz created_at
    }
```

---

## 5. Project Folder Structure

```text
kaprow_kaidow_in_bangsan/
├── .github/workflows/deploy.yml        # Automated CI test + GitHub Pages deployment
├── backend/                            # Node.js + Express + TypeScript REST API
│   ├── src/
│   │   ├── agent/                      # Nong Krok AI Engine, Multi-LLM Adapter, 10 OpenBot Tools
│   │   ├── config/                     # Environment validation (Zod)
│   │   ├── db/                         # Supabase Repo + Local Persistent JSON Repo
│   │   ├── middleware/                 # Auth, Rate-limit, Security headers, Zod validation
│   │   ├── routes/                     # REST endpoints (/restaurants, /tiers, /agent, /openbot, /admin)
│   │   ├── utils/                      # Official 30/30/25/15 Scoring & Fuzzy/Geo Duplicate Checker
│   │   ├── app.ts                      # Express application instance
│   │   └── index.ts                    # Server bootstrap
│   └── tests/                          # Vitest + Supertest integration & security tests
├── frontend/                           # React 18 + TypeScript + Vite + Tailwind CSS + @dnd-kit + Leaflet
│   ├── public/404.html                 # GitHub Pages SPA fallback
│   └── src/
│       ├── api/                        # Typed API client with offline/demo snapshot resilience
│       ├── components/                 # Layout, TierBoard, TierCard, ScoreBreakdown, BangsaenMap
│       ├── pages/                      # All 9 required pages
│       ├── types/                      # Shared domain models
│       └── utils/                      # PNG Canvas exporter, CSV exporter, Share URL encoder
├── openbot/                            # OpenBot Agent Integration Package
│   ├── agent.config.json               # Agent `nong-krok` manifest & 10 tool schemas
│   └── prompts/nong-krok.system.md     # Standalone System Prompt (separated from UI)
├── supabase/
│   └── schema.sql                      # PostgreSQL DDL, Triggers, Indexes, RLS Policies, Storage Bucket
└── docs/                               # Full deliverable documentation (01..06)
```

---

## 6. UI/UX Design Specification

### 6.1 Visual Aesthetic: "Modern Gaming Tier List × Crave-Worthy Food Ranking"
- **Theme**: Dark Slate Gaming Arena (`#0B0F19` background, `#131A2A` elevated cards, crisp subtle borders `#1F293D`) เพื่อให้สีของแต่ละ Tier และภาพหมูกรอบไข่ดาวเยิ้มๆ โดดเด่นสะดุดตาที่สุด
- **Typography**: ฟอนต์ `Prompt` และ `Sarabun` จาก Google Fonts อ่านภาษาไทยชัดเจนทั้งหัวข้อสไตล์ Esports/Gaming และเนื้อหารีวิวอาหาร
- **Distinct Tier Color Palette**:
  - **S Tier (สุดยอด)**: Crimson Flame Gradient (`#FF2E54` → `#FF6B35`) + Gold Glow
  - **A Tier (ยอดเยี่ยม)**: Molten Amber (`#FF8A00` → `#FFB800`)
  - **B Tier (ดี)**: Emerald Basil (`#10B981` → `#34D399`)
  - **C Tier (ปานกลาง)**: Sky Cyan (`#0EA5E9` → `#38BDF8`)
  - **D Tier (ควรปรับปรุง)**: Muted Violet/Slate (`#8B5CF6` → `#64748B`)

### 6.2 Responsive UX (Desktop & Mobile)
- **Desktop**: ลากวางการ์ดข้ามแถว Tier ด้วยเมาส์อย่างลื่นไหล (`@dnd-kit/core` + `@dnd-kit/sortable`) พร้อมแผงคะแนนย่อยและปุ่ม Undo / Save / Export PNG
- **Mobile**: รองรับทั้ง Touch Drag sensor (กดค้าง 180ms เพื่อลากโดยไม่กวนการเลื่อนหน้าจอ) และปุ่ม **Quick Tier Selector (`S/A/B/C/D`)** บนการ์ดเพื่อให้จัดอันดับบนจอมือถือได้รวดเร็วด้วยนิ้วเดียว

### 6.3 Complete 9-Page Information Architecture
1. **Home (`/`)**: Hero ภาพรวมบอร์ดบางแสน, ร้านระดับ S-Tier แนะนำ, สถิติคะแนนสูงสุดแยกหมวด (เจ้าแห่งหมูกรอบ / ไข่ดาวเทพ / คุ้มค่าสุด), ทางลัดคุยกับน้องกรอก
2. **Tier List Board (`/board`)**: บอร์ด 5 ระดับ S–D + Unranked Pool, Drag & Drop, เพิ่ม/ลบร้านออกจากบอร์ด, ปุ่มย้อนกลับ (Undo), บันทึกลง Database, Export PNG / CSV / Share Link
3. **Restaurant Directory (`/restaurants`)**: ค้นหา กรองตาม Tier/ราคา/สถานะ เรียงตามคะแนนรวมหรือหมูกรอบ
4. **Restaurant Detail (`/restaurants/:id`)**: รูปหน้าร้านและอาหาร, กราฟคะแนน 4 แกน (30/30/25/15), พิกัดแผนที่ย่อย, บันทึกส่วนตัว, แหล่งที่มาข้อมูล, ประวัติการเปลี่ยน Tier
5. **Restaurant Map (`/map`)**: แผนที่เต็มจอ Leaflet + OpenStreetMap, หมุดสีตาม Tier, ปุ่มกรอง "ใกล้มหาวิทยาลัยบูรพา (รัศมี 1.5 กม.)", กรองตาม Tier, คลิกหมุดเปิดรายละเอียดและลิงก์ Google Maps
6. **Add Restaurant (`/add` & `/edit/:id`)**: ฟอร์มเพิ่ม/แก้ไขร้าน คำนวณคะแนนรวมอัตโนมัติแบบ Real-time พร้อมระบบตรวจสอบร้านซ้ำทันที
7. **AI Assistant - น้องกรอก (`/assistant`)**: หน้าแชทภาษาธรรมชาติกับ `nong-krok`, ปุ่มตัวอย่างคำสั่ง, แสดงการ์ด Tool Execution Trace (เห็นชัดเจนว่าน้องกรอกเรียก Tool อะไร แยกข้อมูลจริง vs คาดการณ์ และสร้าง Draft อย่างไร)
8. **Admin Dashboard (`/admin`)**: คิวอนุมัติร้าน Draft จากน้องกรอก (`agent_pending_actions`), ตาราง Audit Logs (`agent_logs`), ประวัติการจัดอันดับ (`tier_rankings`), จัดการเผยแพร่/ลบร้าน
9. **Settings (`/settings`)**: ตั้งค่า Admin Access Token, ตรวจสอบสถานะการเชื่อมต่อ Backend / Supabase / OpenBot LLM Provider, ดูสูตรน้ำหนักคะแนน (30/30/25/15) และจัดการข้อมูลสำรอง
