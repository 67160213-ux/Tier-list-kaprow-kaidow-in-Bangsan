import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileClock, History, ShieldCheck, Terminal, XCircle } from 'lucide-react';
import { apiClient } from '../api/client';
import {
  AgentLogEntry,
  AgentPendingAction,
  RANKED_TIERS,
  TierLevel,
  TierRankingHistory,
} from '../types';

export const AdminDashboardPage: React.FC = () => {
  const [pendingActions, setPendingActions] = useState<AgentPendingAction[]>([]);
  const [agentLogs, setAgentLogs] = useState<AgentLogEntry[]>([]);
  const [history, setHistory] = useState<TierRankingHistory[]>([]);
  const [scoreInputs, setScoreInputs] = useState<
    Record<string, { k: string; c: string; f: string; v: string; tier: TierLevel }>
  >({});
  const [banner, setBanner] = useState<string | null>(null);

  const loadOverview = async () => {
    const data = await apiClient.getAdminDashboard();
    setPendingActions(data.pendingActions);
    setAgentLogs(data.agentLogs);
    setHistory(data.history);
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const getDraftScoreState = (id: string) =>
    scoreInputs[id] || { k: '8.5', c: '8.5', f: '8.5', v: '8.5', tier: 'B' as TierLevel };

  const updateDraftScore = (
    id: string,
    field: 'k' | 'c' | 'f' | 'v' | 'tier',
    val: string
  ) => {
    const current = getDraftScoreState(id);
    setScoreInputs((prev) => ({
      ...prev,
      [id]: { ...current, [field]: val },
    }));
  };

  const handleReview = async (actionId: string, decision: 'approve' | 'reject') => {
    try {
      const s = getDraftScoreState(actionId);
      await apiClient.reviewPendingAction(actionId, decision, {
        tier: s.tier,
        scores:
          decision === 'approve'
            ? {
                krapao_score: Number(s.k),
                crispy_pork_score: Number(s.c),
                fried_egg_score: Number(s.f),
                value_score: Number(s.v),
              }
            : undefined,
        review_note:
          decision === 'approve'
            ? 'อนุมัติและให้คะแนนโดยเจ้าของเว็บไซต์'
            : 'ปฏิเสธรายการ Draft โดยเจ้าของเว็บไซต์',
      });
      setBanner(
        decision === 'approve'
          ? 'อนุมัติและเผยแพร่ร้านอาหารขึ้นบอร์ดเรียบร้อยแล้ว!'
          : 'ปฏิเสธรายการ Draft เรียบร้อยแล้ว'
      );
      loadOverview();
    } catch (err) {
      setBanner(`เกิดข้อผิดพลาด: ${(err as Error).message}`);
    }
  };

  const pendingOnly = pendingActions.filter((p) => p.status === 'pending');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <span>Admin Dashboard — อนุมัติร้านจากน้องกรอก & Audit Logs</span>
        </h1>
        <p className="text-xs text-slate-400">
          ตรวจสอบข้อมูลจริง vs ข้อมูลคาดการณ์ กำหนดคะแนนโดยเจ้าของเว็บก่อนเผยแพร่ และตรวจสอบประวัติการทำงาน AI ทุกขั้นตอน
        </p>
      </div>

      {banner && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-4 py-2.5 text-xs text-emerald-200">
          {banner}
        </div>
      )}

      {/* Pending Draft Approvals */}
      <section className="rounded-2xl bg-arena-card border border-arena-border p-5 space-y-4">
        <h2 className="text-base font-extrabold text-amber-300 flex items-center gap-2">
          <FileClock className="w-5 h-5" />
          <span>รายการ Draft รอเจ้าของอนุมัติ ({pendingOnly.length} รายการ)</span>
        </h2>

        {pendingOnly.length === 0 ? (
          <p className="text-xs text-slate-400">
            ยังไม่มีร้าน Draft ค้างรออนุมัติ (ลองสั่งน้องกรอกให้เพิ่มร้านใหม่ในหน้า &ldquo;น้องกรอก AI&rdquo;)
          </p>
        ) : (
          <div className="space-y-4">
            {pendingOnly.map((item) => {
              const s = getDraftScoreState(item.id);
              const payload = item.proposed_payload as Record<string, unknown>;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-arena-bg border border-amber-500/30 p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold mr-2">
                        {item.action_type}
                      </span>
                      <strong className="text-sm text-white">{String(payload.name || '')}</strong>
                    </div>
                    <span className="text-slate-400">แหล่งข้อมูล: {item.data_source}</span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3">
                      <div className="font-bold text-emerald-300 mb-1">ข้อมูลจริงที่ระบุชัดเจน (Verified Facts)</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-200">
                        {(item.fact_vs_inferred?.verified_facts || []).map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3">
                      <div className="font-bold text-amber-300 mb-1">ข้อมูลคาดการณ์ / รอตรวจสอบ</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-200">
                        {(item.fact_vs_inferred?.inferred_or_missing || []).map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Owner Score Assignment before publishing */}
                  <div className="rounded-xl bg-arena-card border border-arena-border p-3 space-y-2">
                    <div className="font-bold text-slate-200">
                      กำหนดคะแนนโดยเจ้าของเว็บไซต์ก่อนเผยแพร่ขึ้นบอร์ด:
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">กะเพรา (30%)</span>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.1}
                          value={s.k}
                          onChange={(e) => updateDraftScore(item.id, 'k', e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg bg-arena-bg border border-arena-border text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">หมูกรอบ (30%)</span>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.1}
                          value={s.c}
                          onChange={(e) => updateDraftScore(item.id, 'c', e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg bg-arena-bg border border-arena-border text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">ไข่ดาว (25%)</span>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.1}
                          value={s.f}
                          onChange={(e) => updateDraftScore(item.id, 'f', e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg bg-arena-bg border border-arena-border text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">ความคุ้มค่า (15%)</span>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.1}
                          value={s.v}
                          onChange={(e) => updateDraftScore(item.id, 'v', e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg bg-arena-bg border border-arena-border text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">จัดเข้า Tier</span>
                        <select
                          value={s.tier}
                          onChange={(e) => updateDraftScore(item.id, 'tier', e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg bg-arena-bg border border-arena-border text-white"
                        >
                          {RANKED_TIERS.map((t) => (
                            <option key={t} value={t}>
                              {t} Tier
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleReview(item.id, 'reject')}
                      className="px-3.5 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900 text-rose-200 font-semibold flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>ปฏิเสธ Draft</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReview(item.id, 'approve')}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>อนุมัติ & เผยแพร่ขึ้นบอร์ด</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Audit Logs & Ranking History */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-arena-card border border-arena-border p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span>AI Agent Audit Logs (`agent_logs`)</span>
          </h2>
          <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
            {agentLogs.length === 0 ? (
              <p className="text-slate-500">ยังไม่มีประวัติการทำงานของ Agent</p>
            ) : (
              agentLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl bg-arena-bg border border-arena-border p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-emerald-300">{log.tool_name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        log.status === 'success'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                  <div className="text-slate-300">{log.message}</div>
                  <div className="text-[10px] text-slate-500">
                    {new Date(log.created_at).toLocaleString('th-TH')}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-arena-card border border-arena-border p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-rose-400" />
            <span>ประวัติการจัดอันดับ (`tier_rankings`)</span>
          </h2>
          <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
            {history.length === 0 ? (
              <p className="text-slate-500">ยังไม่มีประวัติการเปลี่ยนอันดับ</p>
            ) : (
              history.map((h) => (
                <div
                  key={h.id}
                  className="rounded-xl bg-arena-bg border border-arena-border p-3 flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {h.restaurant_name || h.restaurant_id}: {h.previous_tier || 'ใหม่'} →{' '}
                      <span className="text-rose-400 font-bold">{h.new_tier} Tier</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      โดย {h.change_source} • {h.reason}
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500">
                    {new Date(h.created_at).toLocaleString('th-TH')}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
