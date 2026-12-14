# 03 — Setup, Supabase, OpenBot, Testing & Deployment Guide

## 1. Installation (Local)
ต้องการ Node.js ≥ 20
```powershell
cd backend;  copy .env.example .env;  npm install;  npm run dev     # http://localhost:4000/api
cd frontend; copy .env.example .env;  npm install;  npm run dev     # http://localhost:5173
```
ถ้าไม่ได้ตั้งค่า Supabase ระบบจะใช้ **Local Persistent JSON** (`backend/data/runtime-db.json`) อัตโนมัติ — ข้อมูลยังคงอยู่หลังรีสตาร์ท

## 2. Environment Configuration
**backend/.env** (ความลับทั้งหมดอยู่ที่นี่เท่านั้น)
| Key | Description |
|---|---|
| `PORT` | 4000 |
| `CORS_ORIGIN` | เช่น `https://<user>.github.io` (คั่นด้วย `,`) |
| `ADMIN_ACCESS_TOKEN` | Token เจ้าของเว็บ — **เปลี่ยนก่อน Production** (≥ 32 ตัวอักษร) |
| `OPENBOT_API_KEY` | Key ที่ OpenBot ใช้เรียก Tool Gateway |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | ใช้ฝั่ง Backend เท่านั้น ห้ามใส่ Frontend |
| `LLM_PROVIDER` | `rule-engine` (ไม่ต้องใช้ key) / `gemini` / `openai` / `openrouter` |
| `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL` | เปลี่ยน Provider ได้โดยไม่แก้โค้ด (OpenAI-compatible) |
| `ENABLE_OSM_SEARCH` | `true` = ให้น้องกรอกค้นหา OpenStreetMap Nominatim |

**frontend/.env** — มีแค่ `VITE_API_BASE_URL` (ไม่มีความลับ)

## 3. Supabase Setup
1. สร้างโปรเจกต์ที่ supabase.com → **SQL Editor** → วางไฟล์ [schema.sql](../supabase/schema.sql) → Run
   (สร้าง 7 ตาราง, PK/FK/Index/Check, trigger `updated_at`, `total_score` แบบ GENERATED, RLS, Storage bucket `restaurant-photos`)
2. **Project Settings → API** คัดลอก `Project URL` และ `service_role` key ใส่ `backend/.env`
3. รีสตาร์ท backend → `GET /api/health` ต้องแสดง `"storageMode":"supabase"`
4. RLS: anon อ่านได้เฉพาะร้าน `published` เขียนไม่ได้เลย; Backend ใช้ service role (ไม่ถูก RLS บล็อก) และตรวจสิทธิ์ด้วย token ก่อนทุกการเขียน
5. หมายเหตุ: ID ของ seed ในโหมด local เป็น `rest-bs-00x`; ใน Supabase จะเป็น UUID — เพิ่มร้านเริ่มต้นผ่านหน้า Add Restaurant หรือ `POST /api/restaurants`

## 4. OpenBot Agent Configuration
- Agent: [agent.config.json](../openbot/agent.config.json) (id `nong-krok`)
- System Prompt แยกจากเว็บไซต์: [nong-krok.system.md](../openbot/prompts/nong-krok.system.md)
- ตั้ง `BACKEND_BASE_URL`, `OPENBOT_API_KEY`, `LLM_*` ใน OpenBot
- OpenBot ดึง tool schemas จาก `GET /api/openbot/manifest` แล้วเรียก `POST /api/openbot/tools/{name}` ด้วย `{ sessionId, arguments }`
- Agent ไม่มี credential ฐานข้อมูล — เข้าถึงข้อมูลผ่าน Backend เท่านั้น

```bash
curl -H "x-openbot-key: openbot-nong-krok-secret-key" -H "Content-Type: application/json" \
  -d '{"sessionId":"s1","arguments":{"name":"ABC"}}' \
  http://localhost:4000/api/openbot/tools/check_duplicate_restaurant
```

## 5. Testing Guide
```powershell
cd backend; npm test          # Vitest + Supertest (ใช้ DB ไฟล์ชั่วคราว, ปิด OSM)
cd frontend; npm run build    # tsc type-check + production build
```
ครอบคลุม: สูตรคะแนน 30/30/25/15, ตรวจร้านซ้ำ, auth 401, validation 400, SQL-injection payload, บันทึก Tier + history,
manifest 10 tools, บล็อก Agent ให้คะแนน/แก้คะแนน (403), publish ต้องรออนุมัติ, คำสั่งภาษาไทยทั้ง 5 แบบ, audit log, อนุมัติ Draft

Manual test (UI): Board → ลากการ์ด → ย้อนกลับ → บันทึก → Export PNG/CSV/Share; Assistant → กดตัวอย่างคำสั่ง → Admin → อนุมัติพร้อมคะแนน → ร้านขึ้นบอร์ด

## 6. GitHub Pages Deployment
1. Push ขึ้น GitHub (branch `main`)
2. **Settings → Pages → Source: GitHub Actions**
3. **Settings → Secrets and variables → Actions → Variables**: `VITE_API_BASE_URL = https://<your-backend>/api`
4. Workflow [deploy.yml](../.github/workflows/deploy.yml) จะ test backend → build frontend → deploy
5. ใช้ HashRouter (`/#/board`) จึงรีเฟรชหน้าได้บน Pages; `base: './'` รองรับ subpath `/<repo>/`

> GitHub Pages โฮสต์ได้เฉพาะ static frontend — **Backend Node.js ต้อง deploy แยก** (Render / Railway / Fly.io / VPS) ด้วย `npm run build && npm start` และตั้ง env ตามข้อ 2.
> ถ้า backend ออฟไลน์ หน้าเว็บจะเข้าโหมด Static (อ่านข้อมูล cache) แต่ Agent/Admin ต้องใช้ backend

## 7. Security Checklist
- [x] ความลับทั้งหมดใน `backend/.env` (gitignored); Frontend ไม่มี API key / service role key
- [x] RLS เปิดทุกตาราง, anon read-only เฉพาะ published
- [x] Token compare แบบ timing-safe; rate limit; security headers; body limit 200kb
- [x] Zod validate ทุก input; Supabase query builder (parameterized) ป้องกัน SQL injection
- [x] Audit: `agent_logs` ทุก tool call, `tier_rankings` ทุกการย้าย Tier
- [x] Agent least-privilege: ไม่มี tool ลบ, ห้ามคะแนน, Draft-only, publish ต้องอนุมัติ
