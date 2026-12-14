import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Send, ShieldAlert, Sparkles, Terminal, User } from 'lucide-react';
import { apiClient } from '../api/client';
import { AgentToolTrace } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
  toolTraces?: AgentToolTrace[];
  pendingDraftId?: string;
}

const SAMPLE_PROMPTS = [
  'น้องกรอก ช่วยหาร้านกะเพราหมูกรอบไข่ดาวในบางแสน 5 ร้าน',
  'น้องกรอก เพิ่มร้าน กะเพราหมูกรอบนายเอก ราคา 65 บาท อยู่ใกล้ ม.บูรพา',
  'น้องกรอก ช่วยตรวจสอบว่ามีร้าน กะเพราหมูกรอบซอยสดใส อยู่ในระบบแล้วหรือยัง',
  'น้องกรอก แก้ไขราคาของร้าน เฮียหมูกรอบ ซอยซีไซด์ บางแสน เป็น 75 - 95 บาท',
  'น้องกรอก จัดอันดับร้านทั้งหมดตามคะแนนรวม',
];

export const AiAssistantPage: React.FC = () => {
  const [sessionId] = useState(() => `sess-${Date.now()}`);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        'สวัสดีครับ! ผม "น้องกรอก" (OpenBot Agent: nong-krok) ผู้ช่วยดูแลบอร์ดข้าวกะเพราหมูกรอบไข่ดาวบางแสน\n' +
        '• ช่วยค้นหาร้านและพิกัดในบางแสน (ผ่านฐานข้อมูล + OpenStreetMap)\n' +
        '• ตรวจสอบร้านซ้ำก่อนเพิ่มทุกครั้ง\n' +
        '• บันทึกร้านใหม่เป็น Draft รอเจ้าของอนุมัติ และไม่แต่งคะแนนรีวิวขึ้นเองครับ!',
    },
  ]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiClient.chatWithNongKrok(trimmed, sessionId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          provider: res.provider,
          toolTraces: res.toolTraces,
          pendingDraftId: res.pendingDraftId,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `ไม่สามารถติดต่อ Backend API ของน้องกรอกได้ในขณะนี้: ${(err as Error).message} (กรุณาตรวจสอบว่ารันเซิร์ฟเวอร์ Backend ที่พอร์ต 4000 แล้ว)`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      {/* Main Chat Box */}
      <div className="lg:col-span-2 rounded-2xl bg-arena-card border border-arena-border flex flex-col h-[680px] overflow-hidden">
        <div className="p-4 border-b border-arena-border bg-arena-elevated/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-emerald-500/20">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-white">
                น้องกรอก (Nong Krok) — OpenBot AI Agent
              </h1>
              <p className="text-[11px] text-emerald-300">
                Agent ID: nong-krok • เชื่อมต่อผ่าน Backend REST Tools เท่านั้น
              </p>
            </div>
          </div>
          <Link
            to="/admin"
            className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-semibold hover:bg-amber-500/25"
          >
            ดูคิว Draft รออนุมัติ →
          </Link>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${
                  m.role === 'user'
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                }`}
              >
                {m.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div className="max-w-[85%] space-y-2">
                <div
                  className={`rounded-2xl px-4 py-3 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-rose-600 text-white'
                      : 'bg-arena-bg border border-arena-border text-slate-100'
                  }`}
                >
                  {m.text}
                </div>

                {/* Tool Execution Trace */}
                {m.toolTraces && m.toolTraces.length > 0 && (
                  <div className="rounded-xl bg-slate-950/90 border border-emerald-500/30 p-3 space-y-2">
                    <div className="text-[11px] font-bold text-emerald-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5" />
                        <span>OpenBot Tool Execution Trace ({m.toolTraces.length} tools)</span>
                      </span>
                      {m.provider && <span className="text-slate-500">Engine: {m.provider}</span>}
                    </div>
                    {m.toolTraces.map((trace, idx) => (
                      <details
                        key={`${trace.tool}-${idx}`}
                        className="rounded-lg bg-arena-card border border-arena-border px-2.5 py-1.5 text-[11px]"
                      >
                        <summary className="cursor-pointer font-mono text-amber-300 font-semibold">
                          {idx + 1}. {trace.tool}()
                        </summary>
                        <pre className="mt-1.5 text-[10px] text-slate-300 overflow-x-auto">
                          {JSON.stringify({ input: trace.input, output: trace.output }, null, 2)}
                        </pre>
                      </details>
                    ))}
                  </div>
                )}

                {m.pendingDraftId && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold"
                  >
                    <span>สร้าง Draft เรียบร้อย! ไปที่หน้า Admin เพื่อตรวจคะแนนและอนุมัติขึ้นเว็บ →</span>
                  </Link>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-xs text-emerald-300 animate-pulse px-2">
              น้องกรอกกำลังตรวจสอบฐานข้อมูลและประมวลผล Tools...
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="p-3 border-t border-arena-border bg-arena-elevated/50 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="สั่งน้องกรอกเป็นภาษาไทย เช่น เพิ่มร้าน... แก้ไขราคา... ตรวจสอบร้านซ้ำ..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-arena-bg border border-arena-border text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 disabled:opacity-40 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" />
            <span>ส่งคำสั่ง</span>
          </button>
        </form>
      </div>

      {/* Prompt Suggestions & Agent Safety Rules */}
      <div className="space-y-5">
        <div className="rounded-2xl bg-arena-card border border-arena-border p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>ตัวอย่างคำสั่งภาษาธรรมชาติ</span>
          </h2>
          <div className="space-y-2">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => sendPrompt(p)}
                className="w-full text-left p-2.5 rounded-xl bg-arena-bg hover:bg-arena-elevated border border-arena-border text-xs text-slate-200 transition"
              >
                &ldquo;{p}&rdquo;
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-arena-card border border-emerald-500/30 p-5 space-y-2.5 text-xs">
          <h3 className="font-extrabold text-emerald-300 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4" />
            <span>กฎเหล็กของ AI Agent น้องกรอก</span>
          </h3>
          <ul className="space-y-1.5 text-slate-300 list-disc pl-4">
            <li>ห้ามแต่งชื่อร้าน ที่อยู่ พิกัด ราคา หรือเวลาเปิด-ปิดขึ้นเอง</li>
            <li>แยกข้อมูลจริงที่ยืนยันแล้ว กับข้อมูลที่คาดการณ์/ยังขาดอย่างชัดเจน</li>
            <li>ตรวจสอบข้อมูลร้านซ้ำ (`check_duplicate_restaurant`) ก่อนเพิ่มทุกครั้ง</li>
            <li>ห้ามให้คะแนนร้านแทนเจ้าของเว็บไซต์เด็ดขาด</li>
            <li>ร้านใหม่ทุกแห่งถูกบันทึกเป็น <strong>Draft</strong> รอเจ้าของกดอนุมัติในหน้า Admin</li>
            <li>บันทึกประวัติการทำงานลงตาราง `agent_logs` ทุกคำสั่ง</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
