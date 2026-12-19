# 🍳 My Krapao Journey

Personal Food Diary & Restaurant Ranking Website สำหรับบันทึกและจัดอันดับข้าวกะเพราหมูกรอบไข่ดาวส่วนตัว

## Features
- **7-Category Weighted Scoring (100%)**: กะเพรา 25% • หมูกรอบ 25% • ไข่ดาว 15% • ข้าว 10% • ความเข้ากัน 10% • ปริมาณ/คุ้มค่า 10% • ความสะอาด/บริการ 5%
- **Visitor Pages (Read-only)**: Home, My Ranking (Search & Filter), Food Diary, Restaurant Detail, My Map (Leaflet + OpenStreetMap), Best of the Best
- **Admin Dashboard**: Supabase Auth Login, Add/Edit/Delete, Image Upload to Supabase Storage, GPS Coordinates, JSON Import/Export
- **GitHub Actions JSON Sync**: Sync `data/restaurants.json` เข้า Supabase พร้อมระบบป้องกันข้อมูลเก่าทับข้อมูลใหม่ (Stale-Overwrite Protection)
- **Hosting**: GitHub Pages (ไม่ใช้ Vercel)

## Quick Start
```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

## Documentation
- [Architecture, UI/UX, Database & Folder Structure](docs/01-ARCHITECTURE-AND-DESIGN.md)
- [Setup, Supabase, GitHub Secrets, Pages Deploy, Testing & Checklist](docs/02-SETUP-AND-DEPLOY-GUIDE.md)
- [Supabase SQL Schema](supabase/schema.sql)
