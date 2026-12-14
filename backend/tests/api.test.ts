import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { LocalFileRepository } from '../src/db/localFileRepo.js';
import { calculateTotalScore } from '../src/utils/scoring.js';
import { diceSimilarity } from '../src/utils/duplicateCheck.js';

const ADMIN = { 'x-admin-token': 'bangsaen-owner-dev-token' };
const BOT = { 'x-openbot-key': 'openbot-nong-krok-secret-key' };
const dbFile = path.resolve('data', `test-db-${process.pid}.json`);

let app: ReturnType<typeof createApp>;
beforeEach(() => {
  if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
  app = createApp(new LocalFileRepository(dbFile));
});
afterAll(() => {
  if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
});

describe('Scoring engine (30/30/25/15)', () => {
  it('computes official weighted total', () => {
    expect(calculateTotalScore({ krapao_score: 10, crispy_pork_score: 10, fried_egg_score: 10, value_score: 10 })).toBe(10);
    expect(calculateTotalScore({ krapao_score: 9.4, crispy_pork_score: 9.6, fried_egg_score: 9.2, value_score: 9.5 })).toBe(9.43);
  });
  it('returns null when any score missing (never invents)', () => {
    expect(calculateTotalScore({ krapao_score: 9, crispy_pork_score: null, fried_egg_score: 9, value_score: 9 })).toBeNull();
  });
  it('rejects out-of-range scores', () => {
    expect(() => calculateTotalScore({ krapao_score: 11, crispy_pork_score: 1, fried_egg_score: 1, value_score: 1 })).toThrow();
  });
});

describe('Duplicate detection', () => {
  it('detects similar Thai names', () => {
    expect(diceSimilarity('กะเพราหมูกรอบซอยสดใส', 'ร้านกะเพราหมูกรอบซอยสดใส')).toBeGreaterThan(0.8);
  });
});

describe('REST API & security', () => {
  it('health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body.status).toBe('ok');
  });
  it('public lists only published restaurants', async () => {
    const res = await request(app).get('/api/restaurants');
    expect(res.status).toBe(200);
    expect(res.body.restaurants.every((r: { status: string }) => r.status === 'published')).toBe(true);
  });
  it('blocks writes without admin token', async () => {
    const res = await request(app).post('/api/restaurants').send({ name: 'x' });
    expect(res.status).toBe(401);
    const del = await request(app).delete('/api/restaurants/rest-bs-001');
    expect(del.status).toBe(401);
  });
  it('validates input', async () => {
    const res = await request(app).post('/api/restaurants').set(ADMIN).send({ name: 'A', scores: { krapao_score: 99 } });
    expect(res.status).toBe(400);
  });
  it('treats SQL-injection-like input as plain text', async () => {
    const res = await request(app).get('/api/restaurants').query({ q: "'; DROP TABLE restaurants; --" });
    expect(res.status).toBe(200);
    expect(res.body.restaurants).toHaveLength(0);
  });
  it('creates restaurant with auto total score and rejects duplicate', async () => {
    const body = {
      name: 'ร้านทดสอบหมูกรอบใหม่',
      address: 'บางแสน',
      price_range: '60 บาท',
      data_source: 'ทดสอบ',
      scores: { krapao_score: 8, crispy_pork_score: 8, fried_egg_score: 8, value_score: 8 },
    };
    const res = await request(app).post('/api/restaurants').set(ADMIN).send(body);
    expect(res.status).toBe(201);
    expect(res.body.restaurant.scores.total_score).toBe(8);
    const dup = await request(app).post('/api/restaurants').set(ADMIN).send(body);
    expect(dup.status).toBe(409);
  });
  it('saves tier rankings and records history', async () => {
    const res = await request(app)
      .put('/api/tiers/rankings')
      .set(ADMIN)
      .send({ rankings: [{ restaurant_id: 'rest-bs-005', tier: 'A', rank_order: 1 }] });
    expect(res.status).toBe(200);
    const hist = await request(app).get('/api/tiers/history');
    expect(hist.body.history[0].new_tier).toBe('A');
  });
});

describe('OpenBot tool gateway', () => {
  it('requires OpenBot key', async () => {
    const res = await request(app).get('/api/openbot/manifest');
    expect(res.status).toBe(401);
  });
  it('exposes all 10 tools with input & output schemas', async () => {
    const res = await request(app).get('/api/openbot/manifest').set(BOT);
    expect(res.body.tools).toHaveLength(10);
    for (const t of res.body.tools) {
      expect(t.input_schema).toBeTruthy();
      expect(t.output_schema).toBeTruthy();
    }
  });
  it('blocks agent from setting scores in drafts', async () => {
    const res = await request(app)
      .post('/api/openbot/tools/create_restaurant_draft')
      .set(BOT)
      .send({ arguments: { name: 'ร้านแต่งคะแนน', data_source: 'x', verified_facts: [], inferred_or_missing: [], scores: { krapao_score: 10 } } });
    expect(res.status).toBe(403);
  });
  it('blocks agent from editing scores via update_restaurant', async () => {
    const res = await request(app)
      .post('/api/openbot/tools/update_restaurant')
      .set(BOT)
      .send({ arguments: { restaurant_id: 'rest-bs-001', changes: { krapao_score: 1 }, user_instruction: 'x' } });
    expect(res.status).toBe(403);
  });
  it('publish_restaurant only queues approval', async () => {
    const draft = await request(app)
      .post('/api/openbot/tools/create_restaurant_draft')
      .set(BOT)
      .send({ arguments: { name: 'ร้านดราฟต์ทดสอบ', data_source: 'ผู้ใช้แจ้ง', verified_facts: ['ชื่อ'], inferred_or_missing: [] } });
    expect(draft.body.status).toBe('draft');
    const pub = await request(app)
      .post('/api/openbot/tools/publish_restaurant')
      .set(BOT)
      .send({ arguments: { restaurant_id: draft.body.restaurant_id } });
    expect(pub.body.status).toBe('awaiting_owner_approval');
    const detail = await request(app).get(`/api/restaurants/${draft.body.restaurant_id}`);
    expect(detail.body.restaurant.status).toBe('draft');
  });
});

describe('MCP endpoint', () => {
  const mcp = (body: unknown, headers: Record<string, string> = BOT) =>
    request(app)
      .post('/mcp')
      .set({ ...headers, Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' })
      .send(body);
  const parse = (text: string) => {
    const line = text.split('\n').find((l) => l.startsWith('data:'));
    return JSON.parse(line ? line.slice(5) : text);
  };

  it('rejects without key', async () => {
    expect((await mcp({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, {})).status).toBe(401);
  });
  it('lists 10 tools and calls one', async () => {
    const list = await mcp({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
    expect(parse(list.text).result.tools).toHaveLength(10);
    const call = await mcp({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'check_duplicate_restaurant', arguments: { name: 'กะเพราหมูกรอบซอยสดใส' } },
    });
    const out = JSON.parse(parse(call.text).result.content[0].text);
    expect(out.is_duplicate).toBe(true);
  });
});

describe('Nong Krok natural-language agent', () => {
  const chat = (message: string) =>
    request(app).post('/api/agent/chat').set(ADMIN).send({ message, sessionId: 'test-sess' });

  it('adds restaurant as draft with duplicate check first, no scores', async () => {
    const res = await chat('น้องกรอก เพิ่มร้าน ABC ราคา 65 บาท อยู่ใกล้ ม.บูรพา');
    expect(res.body.toolTraces[0].tool).toBe('check_duplicate_restaurant');
    expect(res.body.toolTraces[1].tool).toBe('create_restaurant_draft');
    expect(res.body.pendingDraftId).toBeTruthy();
    const id = res.body.toolTraces[1].output.restaurant_id;
    const detail = await request(app).get(`/api/restaurants/${id}`);
    expect(detail.body.restaurant.status).toBe('draft');
    expect(detail.body.restaurant.scores.total_score).toBeNull();
    expect(detail.body.restaurant.latitude).toBeNull();
  });
  it('refuses duplicate restaurant', async () => {
    const res = await chat('น้องกรอก เพิ่มร้าน กะเพราหมูกรอบซอยสดใส ราคา 60 บาท');
    expect(res.body.toolTraces).toHaveLength(1);
    expect(res.body.reply).toContain('ซ้ำ');
  });
  it('edits price', async () => {
    await chat('น้องกรอก เพิ่มร้าน ABC ราคา 65 บาท');
    const res = await chat('น้องกรอก แก้ไขราคาของร้าน ABC เป็น 70 บาท');
    expect(res.body.toolTraces[0].output.ok).toBe(true);
    expect(res.body.toolTraces[0].output.restaurant.price_range).toBe('70 บาท');
  });
  it('checks existence', async () => {
    const res = await chat('น้องกรอก ช่วยตรวจสอบว่ามีร้าน เฮียหมูกรอบ ซอยซีไซด์ อยู่ในระบบแล้วหรือยัง');
    expect(res.body.toolTraces[0].output.is_duplicate).toBe(true);
  });
  it('ranks all by total score', async () => {
    const res = await chat('น้องกรอก จัดอันดับร้านทั้งหมดตามคะแนนรวม');
    expect(res.body.toolTraces[0].tool).toBe('update_tier');
    expect(res.body.toolTraces[0].output.updated[0].tier).toBe('S');
  });
  it('refuses to score or delete', async () => {
    expect((await chat('น้องกรอก ให้คะแนนร้าน ABC หน่อย')).body.toolTraces).toHaveLength(0);
    expect((await chat('น้องกรอก ลบร้าน ABC')).body.reply).toContain('ไม่มีสิทธิ์');
  });
  it('logs every tool call and owner can approve draft', async () => {
    const res = await chat('น้องกรอก เพิ่มร้าน ร้านอนุมัติทดสอบ ราคา 60 บาท');
    const overview = await request(app).get('/api/admin/overview').set(ADMIN);
    expect(overview.body.agentLogs.length).toBeGreaterThanOrEqual(2);
    const approve = await request(app)
      .post(`/api/admin/pending-actions/${res.body.pendingDraftId}/review`)
      .set(ADMIN)
      .send({ decision: 'approve', tier: 'A', scores: { krapao_score: 9, crispy_pork_score: 9, fried_egg_score: 8, value_score: 8 } });
    expect(approve.body.restaurant.status).toBe('published');
    expect(approve.body.restaurant.scores.total_score).toBe(8.6);
  });
});
