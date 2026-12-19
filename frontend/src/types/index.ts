export interface RestaurantScores {
  score_krapao: number; // 25%
  score_crispy_pork: number; // 25%
  score_fried_egg: number; // 15%
  score_rice: number; // 10%
  score_harmony: number; // 10%
  score_value: number; // 10%
  score_cleanliness: number; // 5%
}

export interface Restaurant extends RestaurantScores {
  id: string;
  slug: string;
  name: string;
  area_zone: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  price_thb: number | null;
  cover_image_url: string;
  gallery_urls: string[];
  visited_date: string;
  notes: string;
  total_score: number;
  is_favorite: boolean;
  is_demo: boolean;
  version: number;
  sync_source: 'dashboard' | 'github_sync';
  created_at: string;
  updated_at: string;
}

export interface RestaurantVisit {
  id: string;
  restaurant_id: string;
  visit_date: string;
  price_thb: number | null;
  dish_ordered: string;
  notes: string;
  photo_url: string;
  created_at: string;
}

export interface RestaurantFormInput extends RestaurantScores {
  slug?: string;
  name: string;
  area_zone: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  price_thb: number | null;
  cover_image_url: string;
  gallery_urls: string[];
  visited_date: string;
  notes: string;
  is_favorite: boolean;
  is_demo?: boolean;
}

export interface ScoreCategoryMeta {
  key: keyof RestaurantScores;
  label: string;
  englishLabel: string;
  weight: number;
  weightPercent: string;
  accentClass: string;
}

export const SCORE_CATEGORIES: ScoreCategoryMeta[] = [
  {
    key: 'score_krapao',
    label: 'รสชาติกะเพรา',
    englishLabel: 'Krapao Flavor',
    weight: 0.25,
    weightPercent: '25%',
    accentClass: 'from-orange-500 to-amber-400',
  },
  {
    key: 'score_crispy_pork',
    label: 'คุณภาพหมูกรอบ',
    englishLabel: 'Crispy Pork',
    weight: 0.25,
    weightPercent: '25%',
    accentClass: 'from-amber-500 to-yellow-400',
  },
  {
    key: 'score_fried_egg',
    label: 'ไข่ดาว',
    englishLabel: 'Fried Egg',
    weight: 0.15,
    weightPercent: '15%',
    accentClass: 'from-yellow-400 to-amber-300',
  },
  {
    key: 'score_rice',
    label: 'คุณภาพข้าว',
    englishLabel: 'Rice Quality',
    weight: 0.1,
    weightPercent: '10%',
    accentClass: 'from-stone-300 to-stone-100',
  },
  {
    key: 'score_harmony',
    label: 'ความเข้ากันของอาหาร',
    englishLabel: 'Harmony',
    weight: 0.1,
    weightPercent: '10%',
    accentClass: 'from-rose-500 to-orange-400',
  },
  {
    key: 'score_value',
    label: 'ปริมาณและความคุ้มค่า',
    englishLabel: 'Portion & Value',
    weight: 0.1,
    weightPercent: '10%',
    accentClass: 'from-emerald-500 to-teal-400',
  },
  {
    key: 'score_cleanliness',
    label: 'ความสะอาดและบริการ',
    englishLabel: 'Cleanliness & Service',
    weight: 0.05,
    weightPercent: '5%',
    accentClass: 'from-sky-400 to-cyan-300',
  },
];
