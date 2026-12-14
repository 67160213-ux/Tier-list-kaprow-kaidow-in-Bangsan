import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Bot,
  Flame,
  Home,
  LayoutGrid,
  ListOrdered,
  MapPin,
  PlusCircle,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { apiClient } from '../api/client';

const NAV_ITEMS = [
  { to: '/', label: 'หน้าแรก', icon: Home },
  { to: '/board', label: 'Tier List', icon: ListOrdered },
  { to: '/restaurants', label: 'คลังร้าน', icon: LayoutGrid },
  { to: '/map', label: 'แผนที่บางแสน', icon: MapPin },
  { to: '/add', label: 'เพิ่มร้าน', icon: PlusCircle },
  { to: '/assistant', label: 'น้องกรอก AI', icon: Bot, highlight: true },
  { to: '/admin', label: 'Admin', icon: ShieldCheck },
  { to: '/settings', label: 'ตั้งค่า', icon: Settings },
];

export const Layout: React.FC = () => {
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [storageMode, setStorageMode] = useState<string>('');

  useEffect(() => {
    apiClient.checkHealth().then((res) => {
      setBackendOnline(res.online);
      setStorageMode(res.storageMode);
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col text-slate-100 pb-20 lg:pb-6">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-arena-border bg-arena-bg/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <NavLink to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-amber-500 flex items-center justify-center shadow-lg shadow-rose-600/30 group-hover:scale-105 transition">
              <Flame className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="font-extrabold tracking-tight text-sm sm:text-base flex items-center gap-2">
                <span>BANGSAEN KRAPAO</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  TIER LIST
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                บอร์ดจัดอันดับข้าวกะเพราหมูกรอบไข่ดาวบางแสน × น้องกรอก AI
              </p>
            </div>
          </NavLink>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                      isActive
                        ? item.highlight
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold shadow-md shadow-emerald-500/20'
                          : 'bg-arena-elevated text-white border border-arena-border'
                        : item.highlight
                        ? 'text-emerald-300 hover:bg-emerald-500/10 border border-emerald-500/30'
                        : 'text-slate-300 hover:text-white hover:bg-arena-card'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Status Pill */}
          <div className="flex items-center gap-2">
            <span
              title={`Storage: ${storageMode || 'checking'}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border ${
                backendOnline
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : backendOnline === false
                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  backendOnline
                    ? 'bg-emerald-400 animate-pulse'
                    : backendOnline === false
                    ? 'bg-amber-400'
                    : 'bg-slate-500'
                }`}
              />
              <span className="hidden sm:inline">
                {backendOnline
                  ? storageMode === 'supabase'
                    ? 'Supabase Live'
                    : 'API Connected'
                  : backendOnline === false
                  ? 'Static Mode'
                  : 'Checking...'}
              </span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-arena-border/60 py-5 text-center text-xs text-slate-500">
        Bangsaen Krapao Tier List • สูตรคะแนนมาตรฐาน กะเพรา 30% | หมูกรอบ 30% | ไข่ดาว 25% | ความคุ้มค่า 15% • Powered by OpenBot Agent &ldquo;น้องกรอก&rdquo;
      </footer>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-arena-card/95 backdrop-blur-md border-t border-arena-border grid grid-cols-5 py-1.5 px-1">
        {[
          NAV_ITEMS[0],
          NAV_ITEMS[1],
          NAV_ITEMS[3],
          NAV_ITEMS[5],
          NAV_ITEMS[6],
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 rounded-lg text-[10px] ${
                  isActive
                    ? 'text-rose-400 font-semibold'
                    : item.highlight
                    ? 'text-emerald-300'
                    : 'text-slate-400'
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
