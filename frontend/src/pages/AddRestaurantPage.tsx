import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Calculator, Save } from 'lucide-react';
import { apiClient } from '../api/client';
import { RANKED_TIERS, TierLevel } from '../types';
import { calculateOfficialTotalScore } from '../utils/exportUtils';

export const AddRestaurantPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [storefrontImageUrl, setStorefrontImageUrl] = useState(
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80'
  );
  const [foodImageUrl, setFoodImageUrl] = useState(
    'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?auto=format&fit=crop&w=900&q=80'
  );
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('13.2815');
  const [longitude, setLongitude] = useState('100.9242');
  const [googleMapsUrl, setGoogleMapsUrl] = useState('');
  const [priceRange, setPriceRange] = useState('60 - 75 บาท');
  const [openingHours, setOpeningHours] = useState('');
  const [tier, setTier] = useState<TierLevel>('B');
  const [visitedDate, setVisitedDate] = useState(new Date().toISOString().slice(0, 10));
  const [personalNotes, setPersonalNotes] = useState('');
  const [dataSource, setDataSource] = useState('สำรวจจริงโดยเจ้าของเว็บไซต์');

  const [krapaoScore, setKrapaoScore] = useState<string>('8.5');
  const [crispyPorkScore, setCrispyPorkScore] = useState<string>('8.5');
  const [friedEggScore, setFriedEggScore] = useState<string>('8.5');
  const [valueScore, setValueScore] = useState<string>('8.5');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiClient.getRestaurantById(id).then(({ restaurant }) => {
      setName(restaurant.name);
      setStorefrontImageUrl(restaurant.storefront_image_url);
      setFoodImageUrl(restaurant.food_image_url);
      setAddress(restaurant.address);
      setLatitude(restaurant.latitude !== null ? String(restaurant.latitude) : '');
      setLongitude(restaurant.longitude !== null ? String(restaurant.longitude) : '');
      setGoogleMapsUrl(restaurant.google_maps_url);
      setPriceRange(restaurant.price_range);
      setOpeningHours(restaurant.opening_hours || '');
      setTier(restaurant.tier);
      setVisitedDate(restaurant.visited_date || '');
      setPersonalNotes(restaurant.personal_notes);
      setDataSource(restaurant.data_source);
      setKrapaoScore(restaurant.scores.krapao_score !== null ? String(restaurant.scores.krapao_score) : '');
      setCrispyPorkScore(
        restaurant.scores.crispy_pork_score !== null ? String(restaurant.scores.crispy_pork_score) : ''
      );
      setFriedEggScore(
        restaurant.scores.fried_egg_score !== null ? String(restaurant.scores.fried_egg_score) : ''
      );
      setValueScore(restaurant.scores.value_score !== null ? String(restaurant.scores.value_score) : '');
    });
  }, [id]);

  const parsedK = krapaoScore !== '' ? Number(krapaoScore) : null;
  const parsedC = crispyPorkScore !== '' ? Number(crispyPorkScore) : null;
  const parsedF = friedEggScore !== '' ? Number(friedEggScore) : null;
  const parsedV = valueScore !== '' ? Number(valueScore) : null;
  const liveTotal = calculateOfficialTotalScore(parsedK, parsedC, parsedF, parsedV);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        name,
        storefront_image_url: storefrontImageUrl,
        food_image_url: foodImageUrl,
        address,
        latitude: latitude !== '' ? Number(latitude) : null,
        longitude: longitude !== '' ? Number(longitude) : null,
        google_maps_url: googleMapsUrl,
        price_range: priceRange,
        opening_hours: openingHours || null,
        tier,
        visited_date: visitedDate || null,
        personal_notes: personalNotes,
        data_source: dataSource,
        status: 'published' as const,
        scores: {
          krapao_score: parsedK,
          crispy_pork_score: parsedC,
          fried_egg_score: parsedF,
          value_score: parsedV,
        },
      };

      if (isEdit && id) {
        const updated = await apiClient.updateRestaurant(id, payload);
        navigate(`/restaurants/${updated.id}`);
      } else {
        const created = await apiClient.createRestaurant(payload);
        navigate(`/restaurants/${created.id}`);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white">
          {isEdit ? 'แก้ไขข้อมูลร้าน & คะแนนรีวิว' : 'เพิ่มร้านข้าวกะเพราหมูกรอบเข้าสู่บอร์ด'}
        </h1>
        <p className="text-xs text-slate-400">
          ระบบคำนวณคะแนนรวมอัตโนมัติตามสูตร: (กะเพรา × 0.30) + (หมูกรอบ × 0.30) + (ไข่ดาว × 0.25) + (ความคุ้มค่า × 0.15)
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl bg-arena-card border border-arena-border p-6 grid sm:grid-cols-2 gap-4 text-xs">
          <div className="sm:col-span-2">
            <label className="block text-slate-300 font-semibold mb-1">ชื่อร้านอาหาร *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น กะเพราหมูกรอบซอยสดใส"
              className="w-full px-3 py-2.5 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-slate-300 font-semibold mb-1">ที่อยู่ร้าน *</label>
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="ซอย / ถนน / โซนบางแสน ชลบุรี"
              className="w-full px-3 py-2.5 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Latitude (พิกัดละติจูด)</label>
            <input
              type="number"
              step="any"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Longitude (พิกัดลองจิจูด)</label>
            <input
              type="number"
              step="any"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">ราคา *</label>
            <input
              required
              value={priceRange}
              onChange={(e) => setPriceRange(e.target.value)}
              placeholder="เช่น 60 - 75 บาท"
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">เวลาเปิด-ปิด (ถ้ามีข้อมูล)</label>
            <input
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              placeholder="เช่น 10:00 - 20:00 น."
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">URL รูปภาพอาหาร</label>
            <input
              value={foodImageUrl}
              onChange={(e) => setFoodImageUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">URL รูปภาพหน้าร้าน</label>
            <input
              value={storefrontImageUrl}
              onChange={(e) => setStorefrontImageUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Google Maps URL</label>
            <input
              value={googleMapsUrl}
              onChange={(e) => setGoogleMapsUrl(e.target.value)}
              placeholder="https://maps.google.com/..."
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">วันที่เข้าร้าน</label>
            <input
              type="date"
              value={visitedDate}
              onChange={(e) => setVisitedDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">ระดับ Tier</label>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as TierLevel)}
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            >
              {RANKED_TIERS.map((t) => (
                <option key={t} value={t}>
                  {t} Tier
                </option>
              ))}
              <option value="UNRANKED">UNRANKED (รอจัดอันดับ)</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">แหล่งที่มาของข้อมูล *</label>
            <input
              required
              value={dataSource}
              onChange={(e) => setDataSource(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-slate-300 font-semibold mb-1">บันทึกส่วนตัว / รีวิวรสชาติ</label>
            <textarea
              rows={3}
              value={personalNotes}
              onChange={(e) => setPersonalNotes(e.target.value)}
              placeholder="จุดเด่นของผัดกะเพรา ความกรอบของหมู ไข่ดาว..."
              className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white"
            />
          </div>
        </div>

        {/* Official Owner Scoring Card */}
        <div className="rounded-2xl bg-arena-card border border-amber-500/30 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-amber-300 flex items-center gap-2">
              <Calculator className="w-5 h-5" />
              <span>ให้คะแนนรีวิวโดยเจ้าของเว็บไซต์ (0 – 10 คะแนน)</span>
            </h2>
            <div className="px-4 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-sm font-black text-amber-300">
              คะแนนรวมอัตโนมัติ: {liveTotal !== null ? `${liveTotal.toFixed(2)} / 10` : 'ยังไม่ได้กรอกครบ'}
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">กะเพรา (30%)</label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={krapaoScore}
                onChange={(e) => setKrapaoScore(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">หมูกรอบ (30%)</label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={crispyPorkScore}
                onChange={(e) => setCrispyPorkScore(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">ไข่ดาว (25%)</label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={friedEggScore}
                onChange={(e) => setFriedEggScore(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">ความคุ้มค่า (15%)</label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={valueScore}
                onChange={(e) => setValueScore(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-arena-bg border border-arena-border text-white font-bold"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-500 hover:to-orange-400 text-white text-sm font-bold flex items-center gap-2 shadow-lg shadow-rose-600/30"
          >
            <Save className="w-4 h-4" />
            <span>{submitting ? 'กำลังบันทึก...' : isEdit ? 'บันทึกการแก้ไข' : 'บันทึกร้านลงบอร์ด'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
