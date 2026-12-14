# 🍳 Bangsaen Krapao Tier List + น้องกรอก AI Agent

บอร์ดจัดอันดับข้าวกะเพราหมูกรอบไข่ดาวบางแสน — React + TypeScript + Tailwind + dnd-kit + Leaflet / Node.js REST API / Supabase PostgreSQL / OpenBot Agent `nong-krok`

## Quick start
```powershell
cd backend;  copy .env.example .env; npm install; npm run dev
cd frontend; copy .env.example .env; npm install; npm run dev   # open http://localhost:5173
```

## Documentation
1. [Architecture, DFD, ERD, Folder Structure, UI/UX](docs/01-ARCHITECTURE.md)
2. [API Documentation + Tool Schemas](docs/02-API.md)
3. [Installation, Env, Supabase, OpenBot, Testing, GitHub Pages](docs/03-SETUP-AND-DEPLOY.md)

| Deliverable | Location |
|---|---|
| SQL Schema | `supabase/schema.sql` |
| OpenBot config / System prompt | `openbot/agent.config.json`, `openbot/prompts/nong-krok.system.md` |
| Tool schemas & implementation | `backend/src/agent/toolSchemas.ts`, `backend/src/agent/tools.ts` |
| CI/CD | `.github/workflows/deploy.yml` |
| Tests | `backend/tests/api.test.ts` |
