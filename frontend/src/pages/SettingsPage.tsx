import React, { useEffect, useState } from 'react';
import { KeyRound, RefreshCw, Server, Sliders } from 'lucide-react';
import { apiClient, getStoredAdminToken, setStoredAdminToken } from '../api/client';

export const SettingsPage: React.FC = () => {
  const [token, setToken] = useState(getStoredAdminToken());
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [health, setHealth] = useState<{
    online: boolean;
    storageMode: string;
    llmProvider: string;
    lastUpdated: string;
  } | null>(null);

  const checkStatus = () => {
    apiClient.checkHealth().then(setHealth);
  };

  useEffect(() => {
    checkStatus();
  }, []);

  const handleSaveToken = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredAdminToken(token);
    setSavedMsg('บันทึก Admin Access Token สำหรับเรียก Backend API เรียบร้อยแล้ว');
    setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white">ตั้งค่าระบบ (Settings)</h1>
        <p className="text-xs text-slate-400">
          จัดการสิทธิ์ผู้ดูแลระบบ ตรวจสอบการเชื่อมต่อ Backend / Supabase / OpenBot และดูสูตรคำนวณคะแนนมาตรฐาน
        </p>
      </div>

      {/* System Connection Health */}
      <div className="rounded-2xl bg-arena-card border border-arena-border p-6 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-400" />
            <span>สถานะการเชื่อมต่อระบบ</span>
          </h2>
          <button
            type="button"
            onClick={checkStatus}
            className="px-3 py-1.5 rounded-lg bg-arena-elevated hover:bg-slate-800 border border-arena-border flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>ตรวจสอบใหม่</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-arena-bg p-3 border border-arena-border">
            <div className="text-slate-400">Backend REST API</div>
            <div className="text-sm font-bold mt-1 text-white">
              {health?.online ? 'เชื่อมต่อสำเร็จ (Online)' : 'Static Demo Mode'}
            </div>
          </div>
          <div className="rounded-xl bg-arena-bg p-3 border border-arena-border">
            <div className="text-slate-400">Database Engine</div>
            <div className="text-sm font-bold mt-1 text-emerald-300">
              {health?.storageMode || '-'}
            </div>
          </div>
          <div className="rounded-xl bg-arena-bg p-3 border border-arena-border">
            <div className="text-slate-400">OpenBot LLM Provider</div>
            <div className="text-sm font-bold mt-1 text-amber-300">
              {health?.llmProvider || '-'}
            </div>
          </div>
        </div>
      </div>

      {/* Admin Access Token */}
      <form
        onSubmit={handleSaveToken}
        className="rounded-2xl bg-arena-card border border-arena-border p-6 space-y-4 text-xs"
      >
        <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-rose-400" />
          <span>ยืนยันสิทธิ์เจ้าของเว็บไซต์ (Admin Authorization Header)</span>
        </h2>
        <p className="text-slate-400">
          ใช้ส่งใน Header `x-admin-token` เมื่อบันทึกอันดับ, แก้ไขคะแนน หรืออนุมัติร้าน Draft จากน้องกรอก (ไม่เก็บ Service Role Key หรือ LLM API Key ใดๆ ไว้บน Frontend)
        </p>
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl bg-arena-bg border border-arena-border text-white"
        />
        {savedMsg && <div className="text-emerald-300 font-semibold">{savedMsg}</div>}
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold"
        >
          บันทึก Token
        </button>
      </form>

      {/* Scoring Formula Reference */}
      <div className="rounded-2xl bg-arena-card border border-arena-border p-6 space-y-3 text-xs">
        <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
          <Sliders className="w-4 h-4 text-amber-400" />
          <span>สูตรคำนวณคะแนนมาตรฐาน (Official Scoring Weights)</span>
        </h2>
        <div className="rounded-xl bg-arena-bg p-3 font-mono text-amber-300 border border-arena-border">
          Total Score = (Krapao × 0.30) + (Crispy Pork × 0.30) + (Fried Egg × 0.25) + (Value × 0.15)
        </div>
        <p className="text-slate-400">
          หมายเหตุความปลอดภัย: API Key ของ LLM และ Supabase Service Role Key ถูกจัดเก็บใน `.env` ฝั่ง Backend เท่านั้น และเปิดใช้งาน Row Level Security (RLS) ใน Supabase ทุกตาราง
        </p>
      </div>
    </div>
  );
};
