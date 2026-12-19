import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Flame,
  Home,
  Lock,
  MapPin,
  Trophy,
} from 'lucide-react';
import { dataService } from '../lib/dataService';

const NAV_ITEMS = [
  { to: '/', label: 'หน้าแรก', icon: Home },
  { to: '/ranking', label: 'My Ranking', icon: Trophy },
  { to: '/diary', label: 'Food Diary', icon: BookOpen },
  { to: '/map', label: 'My Map', icon: MapPin },
  { to: '/best', label: 'Best of Best', icon: Award },
  { to: '/admin', label: 'Admin', icon: Lock },
];

export const Layout: React.FC = () => {
  const isLive = dataService.isLiveSupabase();

  return (
    <div className="min-h-screen flex flex-col text-stone-100 pb-20 lg:pb-8">
      <header className="sticky top-0 z-40 border-b border-obsidian-border bg-obsidian-950/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <NavLink to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-600/20 group-hover:scale-105 transition">
              <Flame className="w-5 h-5 text-stone-950" />
            </div>
            <div>
              <div className="font-serif font-bold tracking-wide text-base sm:text-lg text-stone-50">
                My Krapao Journey
              </div>
              <p className="text-[11px] text-stone-400 hidden sm:block">
                Personal Food Diary &amp; Crispy Pork Krapao Ranking
              </p>
            </div>
          </NavLink>

          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                      isActive
                        ? 'bg-amber-500 text-stone-950 font-bold shadow-md shadow-amber-500/20'
                        : 'text-stone-300 hover:text-white hover:bg-obsidian-850'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border ${
                isLive
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isLive ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span>{isLive ? 'Supabase Live' : 'Demo Mode'}</span>
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 sm:py-8">
        <Outlet />
      </main>

      <footer className="border-t border-obsidian-border/70 py-6 text-center text-xs text-stone-500 px-4">
        My Krapao Journey • บันทึกส่วนตัวเพื่อตามหาข้าวกะเพราหมูกรอบไข่ดาวที่สมบูรณ์แบบ •
        กะเพรา 25% | หมูกรอบ 25% | ไข่ดาว 15% | ข้าว 10% | เข้ากัน 10% | คุ้มค่า 10% | สะอาด 5%
      </footer>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-obsidian-900/95 backdrop-blur-md border-t border-obsidian-border grid grid-cols-5 py-1.5 px-1">
        {[NAV_ITEMS[0], NAV_ITEMS[1], NAV_ITEMS[2], NAV_ITEMS[3], NAV_ITEMS[5]].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 rounded-lg text-[10px] ${
                  isActive ? 'text-amber-400 font-semibold' : 'text-stone-400'
                }`
              }
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
