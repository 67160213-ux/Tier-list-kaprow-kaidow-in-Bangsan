# คู่มือติดตั้ง ตั้งค่า Supabase, GitHub Actions, Deploy GitHub Pages และ Checklist

## 1. วิธีติดตั้ง Dependencies (Local Development)
ต้องมี **Node.js >= 20**

```powershell
# 1. ติดตั้ง Dependencies ของ Frontend
cd frontend
copy .env.example .env
npm install
npm run dev
# เปิดใช้งานที่ http://localhost:5173

# 2. (ทางเลือก) หากต้องการรันสคริปต์ Sync ข้อมูล JSON ในเครื่อง
cd ../scripts
npm install
```

---

## 2. วิธีตั้งค่า Supabase (PostgreSQL + Auth + Storage + RLS)
1. สร้างโปรเจกต์ใหม่ที่ https://supabase.com
2. ไปที่ **SQL Editor** → คัดลอกเนื้อหาทั้งหมดในไฟล์ `supabase/schema.sql` → กด **Run**
   - จะสร้างตาราง `restaurants`, `restaurant_visits`, `sync_logs`
   - สร้างคอลัมน์ `total_score` คำนวณอัตโนมัติ (25/25/15/10/10/10/5)
   - เปิด **Row Level Security (RLS)** ให้ Visitor อ่านได้อย่างเดียว (`SELECT`) และ Admin ที่ Login แล้วเท่านั้นที่เขียนได้
   - สร้าง Storage Bucket ชื่อ `krapao-photos`
3. **สำคัญมาก (ปิดการสมัครสมาชิกสาธารณะ):**
   - ไปที่ **Authentication → Providers → Email** (หรือ User Signups)
   - **ปิด (Disable) "Allow new users to sign up"** เพื่อไม่ให้คนภายนอกสมัครเข้ามาแก้ไขข้อมูล
   - ไปที่ **Authentication → Users → Add user → Create new user** เพื่อสร้างบัญชี Admin ของเจ้าของเว็บเพียงคนเดียว
4. ไปที่ **Project Settings → API** คัดลอก:
   - `Project URL` → ใส่ใน `VITE_SUPABASE_URL`
   - `anon public` key → ใส่ใน `VITE_SUPABASE_ANON_KEY`
   - `service_role` key → **ห้ามใส่ใน Frontend!** ให้เก็บไว้ใน **GitHub Secrets** เท่านั้น

---

## 3. วิธีตั้งค่า GitHub & GitHub Actions Secrets
1. ไปที่ GitHub Repository → **Settings → Secrets and variables → Actions**
2. แท็บ **Secrets** → เพิ่ม New repository secret:
   - `SUPABASE_URL`: Project URL ของ Supabase
   - `SUPABASE_SERVICE_ROLE_KEY`: service_role key (ใช้เฉพาะ workflow `sync-data.yml`)
   - `VITE_SUPABASE_ANON_KEY`: anon public key (หรือใส่ใน Variables ก็ได้)
3. แท็บ **Variables** → เพิ่ม New repository variable:
   - `VITE_SUPABASE_URL`: Project URL ของ Supabase
   - `VITE_SUPABASE_ANON_KEY`: anon public key

---

## 4. วิธี Deploy ขึ้น GitHub Pages (ห้ามใช้ Vercel)
1. ไปที่ **Settings → Pages**
2. ตรง **Build and deployment → Source** เลือก **GitHub Actions**
3. Push โค้ดขึ้น branch `main` (หรือกด **Run workflow** ในแท็บ Actions → `Test, Build & Deploy to GitHub Pages`)
4. รอประมาณ 2 นาที เว็บไซต์จะออนไลน์ที่ `https://<username>.github.io/<repo-name>/`

---

## 5. วิธีจัดการข้อมูลผ่าน GitHub JSON Sync (`data/restaurants.json`)
1. แก้ไขไฟล์ `data/restaurants.json` (หรือ Export จากหน้า Admin Dashboard แล้วนำมาวางทับ)
2. ตรวจสอบว่า `updated_at` ของรายการที่แก้ไขเป็นเวลาปัจจุบัน (ISO-8601 UTC)
3. Commit & Push ขึ้น `main` → Workflow `.github/workflows/sync-data.yml` จะทำงานอัตโนมัติ:
   - ตรวจสอบโครงสร้างข้อมูลด้วย Zod
   - ตรวจสอบ `updated_at` ในฐานข้อมูล: หากใน Admin Dashboard มีการแก้ไขใหม่กว่าไฟล์ JSON จะ **ข้ามรายการนั้น (Skip Stale)** เพื่อป้องกันข้อมูลเก่าทับข้อมูลใหม่โดยไม่ตั้งใจ
   - บันทึกผลลงตาราง `sync_logs`

---

## 6. วิธีทดสอบทุก Feature
- **Automated Tests**: `cd frontend && npm test` (ทดสอบสูตรคำนวณ 7 หมวด และ Schema Validation)
- **TypeScript & Build**: `cd frontend && npm run build`
- **Visitor Flow**:
  1. เปิด Home → ดู Top 3 และสถิติส่วนตัว
  2. เปิด My Ranking → ทดลองค้นหาชื่อร้าน กรองตามโซน กรองตามคะแนน และเฉพาะร้านโปรด
  3. เปิด Food Diary → ตรวจสอบการเรียงตามวันที่ไปกิน
  4. เปิด Restaurant Detail → ตรวจสอบกราฟคะแนน 7 หมวด, พิกัด GPS และปุ่ม Google Maps
  5. เปิด My Map → คลิกหมุดบนแผนที่ Leaflet
  6. เปิด Best of Best → ตรวจสอบแชมป์แยก 7 หมวด
- **Admin Flow**:
  1. เปิด Admin → Login ด้วยบัญชี Supabase Auth
  2. เพิ่มร้านใหม่ + กดดึง GPS + อัปโหลดรูป + กรอกคะแนน 7 หมวด → ตรวจสอบคะแนนรวมอัตโนมัติ
  3. กด Export JSON และลอง Import JSON กลับเข้าสู่ระบบ

---

## 7. วิธีแก้ปัญหาที่พบบ่อย (Troubleshooting)
- **หน้าเว็บขึ้นข้อมูล Demo ตลอด**: ตรวจสอบว่าตั้งค่า `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY` ใน GitHub Variables/Secrets ครบแล้ว และรัน Workflow Deploy ใหม่
- **Login ในหน้า Admin ไม่ได้**: ตรวจสอบว่าสร้าง User ใน Supabase Authentication → Users แล้ว และ Email/Password ถูกต้อง
- **อัปโหลดรูปไม่สำเร็จ**: ตรวจสอบว่าได้รันคำสั่งสร้าง Bucket `krapao-photos` และ Policy ใน `supabase/schema.sql` ครบถ้วน
- **GitHub Actions Sync ข้ามข้อมูล (Skip Stale)**: แสดงว่าข้อมูลใน Supabase ถูกแก้ไขจาก Admin Dashboard หลังไฟล์ JSON แนะนำให้ Export JSON จากหน้า Admin มาอัปเดต `data/restaurants.json` หรือสั่ง Run workflow แบบ `force_sync: true`

---

## 8. Production Launch Checklist
- [ ] รัน `supabase/schema.sql` บน Supabase สำเร็จครบทุกตารางและ RLS
- [ ] ปิด Public Signup ใน Supabase Auth และสร้าง Admin User แล้ว
- [ ] ลบข้อมูล `[DEMO]` ออกจาก `restaurants` และ `data/restaurants.json` ก่อนเปิดใช้งานจริง
- [ ] ตั้งค่า `SUPABASE_SERVICE_ROLE_KEY` ใน GitHub Secrets เท่านั้น (ไม่พบใน Frontend)
- [ ] เปิด GitHub Pages Source = `GitHub Actions` และทดสอบเข้า URL จริงบนทั้ง Desktop และ Mobile
