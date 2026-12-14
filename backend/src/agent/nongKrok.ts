import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { DatabaseRepository } from '../db/repository.js';
import { NONG_KROK_TOOLS } from './toolSchemas.js';
import { executeTool, ToolResult } from './tools.js';

export interface ToolTrace {
  tool: string;
  input: Record<string, unknown>;
  output: ToolResult;
}

export interface AgentReply {
  sessionId: string;
  agent: 'nong-krok';
  reply: string;
  provider: string;
  toolTraces: ToolTrace[];
  requiresClarification: boolean;
  pendingDraftId?: string;
}

interface ChatTurn {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>;
  tool_call_id?: string;
}

/** Conversation context per session (kept in memory, bounded) */
const sessions = new Map<string, { turns: ChatTurn[]; lastRestaurantId?: string; updatedAt: number }>();
const MAX_TURNS = 20;

function loadSystemPrompt(): string {
  const candidates = [
    path.resolve(process.cwd(), '..', 'openbot', 'prompts', 'nong-krok.system.md'),
    path.resolve(process.cwd(), 'openbot', 'prompts', 'nong-krok.system.md'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf-8');
  }
  return 'คุณคือน้องกรอก ผู้ช่วยกรอกข้อมูลร้านกะเพราหมูกรอบบางแสน ห้ามแต่งข้อมูล ห้ามให้คะแนน ร้านใหม่เป็น Draft เสมอ';
}

export function getSession(sessionId: string) {
  let s = sessions.get(sessionId);
  if (!s) {
    s = { turns: [], updatedAt: Date.now() };
    sessions.set(sessionId, s);
  }
  s.updatedAt = Date.now();
  // evict old sessions
  if (sessions.size > 500) {
    const oldest = [...sessions.entries()].sort((a, b) => a[1].updatedAt - b[1].updatedAt)[0];
    sessions.delete(oldest[0]);
  }
  return s;
}

export class NongKrokAgent {
  private readonly systemPrompt = loadSystemPrompt();
  constructor(private readonly repo: DatabaseRepository) {}

  get providerName(): string {
    return env.LLM_PROVIDER !== 'rule-engine' && env.LLM_API_KEY ? env.LLM_PROVIDER : 'rule-engine';
  }

  async chat(message: string, sessionId: string): Promise<AgentReply> {
    const session = getSession(sessionId);
    session.turns.push({ role: 'user', content: message });
    let result: AgentReply;
    if (this.providerName !== 'rule-engine') {
      try {
        result = await this.chatWithLlm(sessionId);
      } catch (err) {
        result = await this.chatWithRules(message, sessionId);
        result.reply += `\n\n(หมายเหตุ: LLM ไม่พร้อมใช้งาน — ${(err as Error).message} จึงใช้ Rule Engine แทน)`;
      }
    } else {
      result = await this.chatWithRules(message, sessionId);
    }
    session.turns.push({ role: 'assistant', content: result.reply });
    session.turns = session.turns.slice(-MAX_TURNS);
    return result;
  }

  // ---------------------------------------------------------------------------
  // LLM mode (OpenAI-compatible function calling: OpenAI / Gemini / OpenRouter)
  // ---------------------------------------------------------------------------
  private baseUrl(): string {
    if (env.LLM_BASE_URL) return env.LLM_BASE_URL.replace(/\/$/, '');
    if (env.LLM_PROVIDER === 'gemini') return 'https://generativelanguage.googleapis.com/v1beta/openai';
    if (env.LLM_PROVIDER === 'openrouter') return 'https://openrouter.ai/api/v1';
    return 'https://api.openai.com/v1';
  }

  private async chatWithLlm(sessionId: string): Promise<AgentReply> {
    const session = getSession(sessionId);
    const traces: ToolTrace[] = [];
    const tools = NONG_KROK_TOOLS.map((t) => ({
      type: 'function',
      function: { name: t.name, description: t.description, parameters: t.input_schema },
    }));
    const messages: ChatTurn[] = [{ role: 'system', content: this.systemPrompt }, ...session.turns];

    for (let step = 0; step < 6; step++) {
      const res = await fetch(`${this.baseUrl()}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.LLM_API_KEY}` },
        body: JSON.stringify({ model: env.LLM_MODEL, messages, tools, temperature: 0.2 }),
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
      const data = (await res.json()) as {
        choices: Array<{ message: ChatTurn }>;
      };
      const msg = data.choices[0].message;
      messages.push(msg);
      if (!msg.tool_calls || msg.tool_calls.length === 0) {
        const draft = traces.find((t) => t.tool === 'create_restaurant_draft' && t.output.ok);
        return {
          sessionId,
          agent: 'nong-krok',
          reply: msg.content || '',
          provider: `${env.LLM_PROVIDER}:${env.LLM_MODEL}`,
          toolTraces: traces,
          requiresClarification: traces.length === 0 && /\?|ไหม|อะไร/.test(msg.content || ''),
          pendingDraftId: draft ? String(draft.output.pending_action_id) : undefined,
        };
      }
      for (const call of msg.tool_calls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || '{}');
        } catch {
          args = {};
        }
        const output = await executeTool(call.function.name, args, {
          repo: this.repo,
          sessionId,
          actor: 'nong-krok',
        });
        traces.push({ tool: call.function.name, input: args, output });
        messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(output) });
      }
    }
    throw new Error('เกินจำนวนรอบการเรียก Tool');
  }

  // ---------------------------------------------------------------------------
  // Rule Engine mode (deterministic Thai NLU, no API key required)
  // ---------------------------------------------------------------------------
  private async call(name: string, args: Record<string, unknown>, sessionId: string, traces: ToolTrace[]) {
    const output = await executeTool(name, args, { repo: this.repo, sessionId, actor: 'nong-krok' });
    traces.push({ tool: name, input: args, output });
    return output;
  }

  private async resolveRestaurant(nameHint: string) {
    const all = await this.repo.listRestaurants({ includeDrafts: true });
    const hint = nameHint.trim();
    return (
      all.find((r) => r.name === hint) ||
      all.find((r) => r.name.includes(hint) || hint.includes(r.name)) ||
      null
    );
  }

  async chatWithRules(raw: string, sessionId: string): Promise<AgentReply> {
    const session = getSession(sessionId);
    const traces: ToolTrace[] = [];
    const text = raw.replace(/^\s*น้องกรอก[\s,]*/, '').trim();
    const base = { sessionId, agent: 'nong-krok' as const, provider: 'rule-engine', toolTraces: traces };

    // 1) Rank all by total score
    if (/จัดอันดับ.*(ทั้งหมด|ทุกร้าน)|เรียง.*คะแนน/.test(text)) {
      const out = await this.call('update_tier', { mode: 'auto_by_score', reason: `คำสั่งผู้ใช้: ${raw}` }, sessionId, traces);
      const updated = (out.updated as Array<{ name: string; tier: string; total_score: number }>) || [];
      const skipped = (out.skipped_no_score as string[]) || [];
      return {
        ...base,
        requiresClarification: false,
        reply:
          `จัดอันดับร้านที่เผยแพร่แล้วตามคะแนนรวม (คะแนนจากเจ้าของเว็บ) เรียบร้อยครับ\n` +
          updated.map((u, i) => `${i + 1}. [${u.tier}] ${u.name} — ${u.total_score}`).join('\n') +
          (skipped.length ? `\n\nข้ามร้านที่ยังไม่มีคะแนน: ${skipped.join(', ')}` : '') +
          `\nเกณฑ์: S ≥ 9.0, A ≥ 8.3, B ≥ 7.5, C ≥ 6.5, D < 6.5`,
      };
    }

    // 2) Update price
    const priceEdit = text.match(/แก้(?:ไข)?ราคา(?:ของ)?(?:ร้าน)?\s*(.+?)\s*เป็น\s*([\d\s\-–]+)\s*บาท?/);
    if (priceEdit) {
      const target = await this.resolveRestaurant(priceEdit[1]);
      if (!target) {
        return { ...base, requiresClarification: true, reply: `ไม่พบร้าน "${priceEdit[1]}" ในระบบครับ ช่วยระบุชื่อร้านให้ชัดเจนอีกครั้งได้ไหมครับ` };
      }
      const nums = priceEdit[2].match(/\d+/g)!.map(Number);
      const changes = {
        price_min: nums[0],
        price_max: nums[1] ?? nums[0],
        price_range: nums[1] ? `${nums[0]} - ${nums[1]} บาท` : `${nums[0]} บาท`,
      };
      const out = await this.call('update_restaurant', { restaurant_id: target.id, changes, user_instruction: raw }, sessionId, traces);
      session.lastRestaurantId = target.id;
      return {
        ...base,
        requiresClarification: false,
        reply: out.ok
          ? `แก้ไขราคาร้าน "${target.name}" จาก ${target.price_range} เป็น ${changes.price_range} เรียบร้อยครับ (แหล่งข้อมูล: คำสั่งผู้ใช้ผ่านแชท)`
          : `แก้ไขไม่สำเร็จ: ${out.error}`,
      };
    }

    // 3) Duplicate check
    const dupAsk = text.match(/ตรวจสอบ(?:ว่า)?(?:มี)?(?:ร้าน)?\s*(.+?)\s*(?:อยู่)?ในระบบ/);
    if (dupAsk || /ตรวจสอบ.*ซ้ำ/.test(text)) {
      const nm = dupAsk ? dupAsk[1].replace(/^นี้$/, '').trim() : '';
      if (!nm || nm === 'นี้') {
        return { ...base, requiresClarification: true, reply: 'ต้องการให้ตรวจสอบร้านชื่ออะไรครับ? กรุณาระบุชื่อร้าน' };
      }
      const out = await this.call('check_duplicate_restaurant', { name: nm }, sessionId, traces);
      const matches = (out.matches as Array<{ name: string; status: string; reason: string }>) || [];
      return {
        ...base,
        requiresClarification: false,
        reply: out.is_duplicate
          ? `พบร้านที่ตรงหรือคล้ายกับ "${nm}" ในระบบแล้วครับ:\n` +
            matches.map((m) => `• ${m.name} [${m.status}] — ${m.reason}`).join('\n')
          : `ยังไม่มีร้าน "${nm}" ในระบบครับ ถ้าต้องการให้เพิ่มเป็น Draft พิมพ์ "น้องกรอก เพิ่มร้าน ${nm} ราคา ... บาท" ได้เลยครับ`,
      };
    }

    // 4) Add restaurant
    const addMatch = text.match(/^เพิ่มร้าน\s*(.+)$/);
    if (addMatch) {
      const body = addMatch[1];
      const name = body.split(/\s+(?:ราคา|อยู่|ที่อยู่|ใกล้|เปิด|พิกัด)/)[0].trim();
      if (!name || name.length < 2) {
        return { ...base, requiresClarification: true, reply: 'ร้านชื่ออะไรครับ? ผมต้องมีชื่อร้านก่อนจึงจะเพิ่มได้' };
      }
      const priceM = body.match(/ราคา\s*([\d]+)(?:\s*[-–]\s*(\d+))?\s*บาท?/);
      const nearM = body.match(/(?:อยู่)?(ใกล้\s*[^,]+?|ที่อยู่\s*[^,]+?|อยู่\s*[^,]+?)(?:\s+เปิด|\s+พิกัด|$)/);
      const hoursM = body.match(/เปิด\s*([\d.:]+\s*[-–]\s*[\d.:]+(?:\s*น\.)?)/);
      const coordM = body.match(/พิกัด\s*(1[0-9]\.\d+)\s*,\s*(10[0-9]\.\d+)/);

      const verified = [`ชื่อร้าน: ${name} (ผู้ใช้แจ้ง)`];
      const missing: string[] = [];
      let priceMin: number | null = null;
      let priceMax: number | null = null;
      let priceRange = '';
      if (priceM) {
        priceMin = Number(priceM[1]);
        priceMax = priceM[2] ? Number(priceM[2]) : priceMin;
        priceRange = priceM[2] ? `${priceMin} - ${priceMax} บาท` : `${priceMin} บาท`;
        verified.push(`ราคา: ${priceRange} (ผู้ใช้แจ้ง)`);
      } else missing.push('ราคา: ไม่มีข้อมูล');
      let address = '';
      if (nearM) {
        address = nearM[1].replace(/^อยู่\s*/, '').trim();
        verified.push(`ตำแหน่งโดยประมาณ: "${address}" (ผู้ใช้แจ้ง ไม่ใช่ที่อยู่เต็ม)`);
        missing.push('ที่อยู่เต็ม: รอตรวจสอบ');
      } else missing.push('ที่อยู่: ไม่มีข้อมูล');
      let lat: number | null = null;
      let lng: number | null = null;
      if (coordM) {
        lat = Number(coordM[1]);
        lng = Number(coordM[2]);
        verified.push(`พิกัด: ${lat}, ${lng} (ผู้ใช้แจ้ง)`);
      } else missing.push('พิกัด: ไม่มีข้อมูล — ไม่ระบุเองเพื่อป้องกันข้อมูลผิด');
      if (hoursM) verified.push(`เวลาเปิด-ปิด: ${hoursM[1]} (ผู้ใช้แจ้ง)`);
      else missing.push('เวลาเปิด-ปิด: ไม่มีข้อมูล');
      missing.push('คะแนนทั้ง 4 หมวด: รอเจ้าของเว็บไซต์ให้คะแนน');

      const dup = await this.call('check_duplicate_restaurant', { name, latitude: lat, longitude: lng }, sessionId, traces);
      if (dup.is_duplicate) {
        const m = (dup.matches as Array<{ name: string; reason: string }>)[0];
        return {
          ...base,
          requiresClarification: true,
          reply: `ไม่สร้างร้านใหม่ครับ เพราะพบร้านที่อาจซ้ำ: "${m.name}" (${m.reason})\nถ้าเป็นคนละร้านจริง กรุณาระบุชื่อให้แตกต่างหรือแจ้งพิกัดเพิ่มเติมครับ`,
        };
      }
      const out = await this.call(
        'create_restaurant_draft',
        {
          name,
          address,
          price_range: priceRange,
          price_min: priceMin,
          price_max: priceMax,
          latitude: lat,
          longitude: lng,
          opening_hours: hoursM ? hoursM[1] : null,
          data_source: 'ผู้ใช้แจ้งผ่านแชทน้องกรอก',
          verified_facts: verified,
          inferred_or_missing: missing,
        },
        sessionId,
        traces
      );
      if (!out.ok) return { ...base, requiresClarification: false, reply: `สร้าง Draft ไม่สำเร็จ: ${out.error}` };
      session.lastRestaurantId = String(out.restaurant_id);
      return {
        ...base,
        requiresClarification: missing.length > 1,
        pendingDraftId: String(out.pending_action_id),
        reply:
          `บันทึกร้าน "${name}" เป็น Draft แล้วครับ (ยังไม่แสดงบนเว็บ)\n\n` +
          `✅ ข้อมูลที่ยืนยัน:\n${verified.map((v) => `• ${v}`).join('\n')}\n\n` +
          `⚠️ ข้อมูลที่ขาด/ต้องตรวจสอบ:\n${missing.map((v) => `• ${v}`).join('\n')}\n\n` +
          `แหล่งข้อมูล: ผู้ใช้แจ้งผ่านแชท\nDraft ID: ${out.restaurant_id}\n` +
          `กรุณาไปที่ Admin Dashboard เพื่อให้คะแนนและอนุมัติเผยแพร่ครับ ถ้ามีพิกัดหรือเวลาเปิด-ปิด แจ้งเพิ่มได้เลยครับ`,
      };
    }

    // 5) Search
    if (/หา|ค้นหา|แนะนำ/.test(text)) {
      const limit = Number(text.match(/(\d+)\s*ร้าน/)?.[1] || 5);
      const out = await this.call(
        'search_restaurants',
        { query: 'กะเพรา', limit, include_external: true },
        sessionId,
        traces
      );
      const internal = (out.internal as Array<{ name: string; tier: string; status: string; total_score: number | null; price_range: string }>) || [];
      const external = (out.external as Array<{ name: string; address: string; source: string }>) || [];
      return {
        ...base,
        requiresClarification: true,
        reply:
          `ผลการค้นหาร้านกะเพราในบางแสน (สูงสุด ${limit} ร้าน)\n\n` +
          `📂 ในระบบแล้ว (${internal.length}):\n` +
          (internal.map((r) => `• [${r.tier}] ${r.name} — ${r.price_range} — คะแนน ${r.total_score ?? 'ยังไม่มี'} (${r.status})`).join('\n') || '• ไม่มี') +
          `\n\n🌐 พบจาก OpenStreetMap — ยังไม่ยืนยัน (${external.length}):\n` +
          (external.map((e) => `• ${e.name} — ${e.address}\n  แหล่ง: ${e.source}`).join('\n') || `• ไม่พบ (${out.note})`) +
          `\n\nผมไม่เติมราคา คะแนน หรือเวลาเปิด-ปิดเองนะครับ ต้องการเพิ่มร้านไหนเป็น Draft บอกชื่อร้านได้เลยครับ`,
      };
    }

    // 6) Map / near Burapha
    if (/ใกล้.*บูรพา|แผนที่|พิกัด/.test(text)) {
      const out = await this.call('get_restaurant_map_data', { near_burapha_km: 2 }, sessionId, traces);
      const pts = (out.points as Array<{ name: string; tier: string; distance_from_burapha_km: number }>) || [];
      return {
        ...base,
        requiresClarification: false,
        reply: `ร้านในรัศมี 2 กม. จาก ม.บูรพา:\n` + pts.map((p) => `• [${p.tier}] ${p.name} — ${p.distance_from_burapha_km} กม.`).join('\n'),
      };
    }

    // 7) Score requests — refuse to invent
    if (/ให้คะแนน|ประเมินคะแนน|คะแนน.*เท่าไหร่/.test(text)) {
      return {
        ...base,
        requiresClarification: false,
        reply: 'ขออภัยครับ ผมไม่มีสิทธิ์ให้คะแนนร้านแทนเจ้าของเว็บไซต์ กรุณาให้คะแนนผ่านหน้าแก้ไขร้านหรือ Admin Dashboard ครับ (ผมช่วยคำนวณคะแนนรวมจากคะแนนที่คุณให้ได้นะครับ)',
      };
    }

    // 8) Delete requests — no tool
    if (/ลบ/.test(text)) {
      return {
        ...base,
        requiresClarification: false,
        reply: 'น้องกรอกไม่มีสิทธิ์ลบร้านครับ เพื่อความปลอดภัย การลบต้องทำโดยเจ้าของเว็บไซต์ในหน้า คลังร้าน หรือ Admin Dashboard',
      };
    }

    // 9) List
    if (/รายการ|ทั้งหมด|มีร้านอะไร/.test(text)) {
      const out = await this.call('get_restaurant_list', { sort_by: 'total_score' }, sessionId, traces);
      const list = (out.restaurants as Array<{ name: string; tier: string; total_score: number | null }>) || [];
      return {
        ...base,
        requiresClarification: false,
        reply: `ร้านที่เผยแพร่ทั้งหมด ${list.length} ร้าน:\n` + list.map((r) => `• [${r.tier}] ${r.name} (${r.total_score ?? '-'})`).join('\n'),
      };
    }

    return {
      ...base,
      requiresClarification: true,
      reply:
        'น้องกรอกยังไม่แน่ใจว่าต้องการให้ทำอะไรครับ ลองสั่งแบบนี้ได้เลย:\n' +
        '• ช่วยหาร้านกะเพราหมูกรอบไข่ดาวในบางแสน 5 ร้าน\n' +
        '• เพิ่มร้าน ABC ราคา 65 บาท อยู่ใกล้ ม.บูรพา\n' +
        '• แก้ไขราคาของร้าน ABC เป็น 70 บาท\n' +
        '• ช่วยตรวจสอบว่ามีร้าน ABC อยู่ในระบบแล้วหรือยัง\n' +
        '• จัดอันดับร้านทั้งหมดตามคะแนนรวม',
    };
  }
}
