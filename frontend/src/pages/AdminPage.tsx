import React, { useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import {
  Crosshair,
  Download,
  Edit3,
  Lock,
  LogOut,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { dataService } from '../lib/dataService';
import { Restaurant, RestaurantFormInput, SCORE_CATEGORIES } from '../types';
import { calculateWeightedScore, sortRestaurantsByRank } from '../utils/scoring';

const EMPTY_FORM: RestaurantFormInput = {
  name: '',
  area_zone: '',
  address: '',
  latitude: null,
  longitude: null,
  price_thb: 70,
  cover_image_url: '',
  gallery_urls: [],
  visited_date: new Date().toISOString().slice(0, 10),
  notes: '',
  score_krapao: 8.5,
  score_crispy_pork: 8.5,
  score_fried_egg: 8.5,
  score_rice: 8.0,
  score_harmony: 8.5,
  score_value: 8.0,
  score_cleanliness: 8.5,
  is_favorite: false,
  is_demo: false,
};

export const AdminPage: React.FC = () => {
  const isLive = dataService.isLiveSupabase();
  const [session, setSession] = useState<Session | null>(null);
  const [demoUnlocked, setDemoUnlocked] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RestaurantFormInput>(EMPTY_FORM);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadList = async () => {
    const res = await dataService.listRestaurants();
    setRestaurants(sortRestaurantsByRank(res.restaurants));
  };

  useEffect(() => {
    dataService.getSession().then(setSession);
    loadList();
  }, []);

  const isAuthenticated = isLive ? Boolean(session) : demoUnlocked;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const s = await dataService.signIn(email, password);
      setSession(s);
    } catch (err) {
      setAuthError((err as Error).message);
    }
  };

  const handleLogout = async () => {
    await dataService.signOut();
    setSession(null);
    setDemoUnlocked(false);
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setStatusMsg('เบราว์เซอร์ไม่รองรับ Geolocation');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        }));
        setStatusMsg('ดึงพิกัด GPS ปัจจุบันสำเร็จ');
      },
      (err) => setStatusMsg(`ไม่สามารถดึงพิกัดได้: ${err.message}`)
    );
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const url = await dataService.uploadPhoto(file);
      setForm((prev) => ({ ...prev, cover_image_url: url }));
      setStatusMsg('อัปโหลดรูปภาพไปยัง Supabase Storage สำเร็จ!');
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      if (editingId) {
        await dataService.updateRestaurant(editingId, form);
        setStatusMsg('อัปเดตข้อมูลร้านเรียบร้อยแล้ว');
      } else {
        await dataService.createRestaurant(form);
        setStatusMsg('เพิ่มร้านใหม่เข้าสู่ไดอารี่เรียบร้อยแล้ว');
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadList();
    } catch (err) {
      setStatusMsg(`เกิดข้อผิดพลาด: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (r: Restaurant) => {
    setEditingId(r.id);
    setForm({
      slug: r.slug,
      name: r.name,
      area_zone: r.area_zone,
      address: r.address,
      latitude: r.latitude,
      longitude: r.longitude,
      price_thb: r.price_thb,
      cover_image_url: r.cover_image_url,
      gallery_urls: r.gallery_urls,
      visited_date: r.visited_date,
      notes: r.notes,
      score_krapao: r.score_krapao,
      score_crispy_pork: r.score_crispy_pork,
      score_fried_egg: r.score_fried_egg,
      score_rice: r.score_rice,
      score_harmony: r.score_harmony,
      score_value: r.score_value,
      score_cleanliness: r.score_cleanliness,
      is_favorite: r.is_favorite,
      is_demo: r.is_demo,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`ยืนยันการลบร้าน "${name}"?`)) return;
    try {
      await dataService.deleteRestaurant(id);
      setStatusMsg(`ลบร้าน "${name}" เรียบร้อย`);
      await loadList();
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  };

  const handleExportJson = () => {
    const content = dataService.exportToJson(restaurants);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'restaurants.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await dataService.importFromJson(text);
      setStatusMsg(
        `นำเข้า JSON สำเร็จ ${res.imported} ร้าน (ข้ามข้อมูลเก่ากว่าในฐานข้อมูล ${res.skippedStale} ร้าน)`
      );
      await loadList();
    } catch (err) {
      setStatusMsg(`นำเข้า JSON ไม่สำเร็จ: ${(err as Error).message}`);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto rounded-3xl bg-obsidian-900 border border-obsidian-border p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white">Admin Login (สำหรับเจ้าของเว็บเท่านั้น)</h1>
          <p className="text-xs text-stone-400">
            {isLive
              ? 'เข้าสู่ระบบด้วยบัญชี Supabase Auth เพื่อจัดการข้อมูลร้านอาหาร'
              : 'โหมด Demo: ยังไม่ได้ตั้งค่า Supabase สามารถทดลองใช้งานในเบราว์เซอร์ได้'}
          </p>
        </div>

        {isLive ? (
          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            <div>
              <label className="block text-stone-300 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
              />
            </div>
            <div>
              <label className="block text-stone-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
              />
            </div>
            {authError && <div className="text-rose-400">{authError}</div>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold"
            >
              เข้าสู่ระบบ
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setDemoUnlocked(true)}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm"
          >
            เปิดหน้า Admin Dashboard (Demo Mode)
          </button>
        )}
      </div>
    );
  }

  const liveTotal = calculateWeightedScore(form);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Admin Dashboard — จัดการข้อมูลส่วนตัว</h1>
          <p className="text-xs text-stone-400">
            เพิ่ม/แก้ไข/ลบ ร้านอาหาร อัปโหลดรูป คำนวณคะแนน 7 หมวด และ Import/Export JSON
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3.5 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 border border-obsidian-border text-stone-200 flex items-center gap-1.5"
          >
            <Download className="w-4 h-4 text-amber-400" />
            <span>Export JSON</span>
          </button>

          <label className="px-3.5 py-2 rounded-xl bg-obsidian-900 hover:bg-obsidian-800 border border-obsidian-border text-stone-200 flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4 text-emerald-400" />
            <span>Import JSON</span>
            <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
          </label>

          <button
            type="button"
            onClick={handleLogout}
            className="px-3.5 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-500/30 text-rose-200 flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-4 py-2.5 text-xs text-amber-200">
          {statusMsg}
        </div>
      )}

      {/* Form Add / Edit */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-obsidian-900 border border-obsidian-border p-6 space-y-6 text-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-amber-300 flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span>{editingId ? 'แก้ไขข้อมูลร้านอาหาร' : 'บันทึกร้านอาหารใหม่'}</span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-stone-400 hover:text-white underline"
            >
              ยกเลิกการแก้ไข
            </button>
          )}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-stone-300 mb-1">ชื่อร้านอาหาร *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
            />
          </div>

          <div>
            <label className="block text-stone-300 mb-1">โซน / ย่าน</label>
            <input
              value={form.area_zone}
              onChange={(e) => setForm({ ...form, area_zone: e.target.value })}
              placeholder="เช่น บางแสน, อ่างศิลา, สาทร"
              className="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-stone-300 mb-1">ที่อยู่ร้าน</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
            />
          </div>

          <div>
            <label className="block text-stone-300 mb-1">ราคา (บาท)</label>
            <input
              type="number"
              min={0}
              value={form.price_thb ?? ''}
              onChange={(e) =>
                setForm({ ...form, price_thb: e.target.value ? Number(e.target.value) : null })
              }
              className="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
            />
          </div>

          <div>
            <label className="block text-stone-300 mb-1">วันที่ไปกิน *</label>
            <input
              type="date"
              required
              value={form.visited_date}
              onChange={(e) => setForm({ ...form, visited_date: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
            />
          </div>

          <div>
            <label className="block text-stone-300 mb-1">Latitude</label>
            <input
              type="number"
              step="any"
              value={form.latitude ?? ''}
              onChange={(e) =>
                setForm({ ...form, latitude: e.target.value ? Number(e.target.value) : null })
              }
              className="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
            />
          </div>

          <div>
            <label className="block text-stone-300 mb-1">Longitude + ดึง GPS</label>
            <div className="flex gap-2">
              <input
                type="number"
                step="any"
                value={form.longitude ?? ''}
                onChange={(e) =>
                  setForm({ ...form, longitude: e.target.value ? Number(e.target.value) : null })
                }
                className="flex-1 px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
              />
              <button
                type="button"
                onClick={handleUseCurrentGps}
                title="ใช้พิกัด GPS ปัจจุบัน"
                className="px-3 rounded-xl bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-border text-amber-400"
              >
                <Crosshair className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-stone-300 mb-1">URL รูปภาพอาหาร</label>
            <input
              value={form.cover_image_url}
              onChange={(e) => setForm({ ...form, cover_image_url: e.target.value })}
              placeholder="https://..."
              className="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
            />
          </div>

          <div>
            <label className="block text-stone-300 mb-1">หรืออัปโหลดรูปเข้า Storage</label>
            <input
              type="file"
              accept="image/*"
              disabled={uploading}
              onChange={handleImageUpload}
              className="w-full text-stone-300 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-amber-500/20 file:text-amber-300 file:font-semibold"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-stone-300 mb-1">บันทึกความประทับใจ</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-obsidian-950 border border-obsidian-border text-white"
            />
          </div>
        </div>

        {/* 7 Scoring Sliders */}
        <div className="rounded-2xl bg-obsidian-950 border border-amber-500/30 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-stone-100">ให้คะแนน 7 หมวด (เต็ม 10)</span>
            <span className="px-4 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-extrabold text-sm">
              คะแนนรวมอัตโนมัติ: {liveTotal.toFixed(2)} / 10
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SCORE_CATEGORIES.map((cat) => (
              <div key={cat.key} className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-stone-300">
                    {cat.label} ({cat.weightPercent})
                  </span>
                  <span className="font-bold text-amber-300">{form[cat.key]}</span>
                </div>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={form[cat.key]}
                  onChange={(e) =>
                    setForm({ ...form, [cat.key]: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-obsidian-900 border border-obsidian-border text-white font-bold"
                />
              </div>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-stone-200 pt-1">
            <input
              type="checkbox"
              checked={form.is_favorite}
              onChange={(e) => setForm({ ...form, is_favorite: e.target.checked })}
              className="accent-amber-500"
            />
            <span>ปักหมุดเป็นร้านโปรด (Favorite)</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'กำลังบันทึก...' : editingId ? 'อัปเดตข้อมูลร้าน' : 'บันทึกลงไดอารี่'}</span>
          </button>
        </div>
      </form>

      {/* Existing Restaurants Table */}
      <section className="rounded-2xl bg-obsidian-900 border border-obsidian-border overflow-hidden">
        <div className="p-4 border-b border-obsidian-border font-bold text-sm text-stone-100">
          รายการร้านทั้งหมดในระบบ ({restaurants.length} ร้าน)
        </div>
        <div className="divide-y divide-obsidian-border">
          {restaurants.map((r, idx) => (
            <div
              key={r.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-obsidian-850/50"
            >
              <div className="flex items-center gap-3">
                <span className="font-bold text-amber-400 w-6">#{idx + 1}</span>
                <div>
                  <div className="font-bold text-sm text-stone-100">{r.name}</div>
                  <div className="text-stone-400">
                    {r.area_zone} • {r.visited_date} • คะแนนรวม {r.total_score.toFixed(2)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleEditClick(r)}
                  className="px-3 py-1.5 rounded-lg bg-obsidian-850 hover:bg-obsidian-800 border border-obsidian-border text-stone-200 flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                  <span>แก้ไข</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(r.id, r.name)}
                  className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ลบ</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
