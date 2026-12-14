# 02 — API Documentation

Base URL: `http://localhost:4000/api` (production: your Node host, e.g. Render/Railway/Fly)

## Authentication
| Header | Used by | Scope |
|---|---|---|
| `x-admin-token: <ADMIN_ACCESS_TOKEN>` | เจ้าของเว็บ (Frontend Settings) | เขียนข้อมูลทั้งหมด, Admin, Agent chat |
| `x-openbot-key: <OPENBOT_API_KEY>` | OpenBot runtime | `/api/openbot/*`, `/api/agent/chat` เท่านั้น (ไม่มีสิทธิ์ REST เขียนตรง) |

Public (ไม่ต้อง auth): `GET /health`, `GET /restaurants`, `GET /restaurants/:id`, `GET /tiers/history`

## REST Endpoints
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | – | สถานะ, storageMode (`supabase` / `local-persistent-json`), llmProvider |
| GET | `/restaurants?q=&tier=&includeDrafts=true` | – | รายการร้าน + `lastUpdated` |
| GET | `/restaurants/:id` | – | รายละเอียด + ประวัติ Tier |
| POST | `/restaurants` | admin | สร้างร้าน (ตรวจร้านซ้ำ → 409) คะแนนรวมคำนวณอัตโนมัติ |
| PUT | `/restaurants/:id` | admin | แก้ไขบางฟิลด์ |
| DELETE | `/restaurants/:id` | admin | ลบร้าน |
| POST | `/restaurants/:id/images` | admin | เพิ่มรูป (ต้องมี `source_attribution`) |
| PUT | `/tiers/rankings` | admin | `{ rankings:[{restaurant_id,tier,rank_order}], reason }` |
| GET | `/tiers/history` | – | ประวัติการจัดอันดับ 50 รายการล่าสุด |
| GET | `/admin/overview` | admin | pendingActions, agentLogs, history |
| POST | `/admin/pending-actions/:id/review` | admin | `{ decision:'approve'|'reject', tier, scores, review_note }` |
| POST | `/agent/chat` | admin/openbot | `{ message, sessionId }` → `AgentReply` |

### Example: create restaurant
```bash
curl -X POST http://localhost:4000/api/restaurants \
  -H "Content-Type: application/json" -H "x-admin-token: bangsaen-owner-dev-token" \
  -d '{"name":"ร้านใหม่","address":"บางแสน","price_range":"60 บาท","data_source":"สำรวจเอง",
       "scores":{"krapao_score":8,"crispy_pork_score":9,"fried_egg_score":8,"value_score":7}}'
# → 201 { restaurant: { ..., scores: { total_score: 8.15 } } }
```

## OpenBot Tool Gateway
| Method | Path | Description |
|---|---|---|
| GET | `/openbot/manifest` | agent id + 10 tools พร้อม `input_schema` / `output_schema` |
| GET | `/openbot/tools` | รายการ tools |
| POST | `/openbot/tools/:toolName` | `{ sessionId, arguments }` → output ตาม schema (403 ถ้าถูกบล็อกโดยกฎ) |
| POST | `/openbot/chat` | สั่งงานภาษาธรรมชาติ ส่งสรุปกลับ OpenBot |
| GET | `/openbot/sessions/:sessionId/context` | Conversation context |

### Tools (schema เต็มอยู่ใน [toolSchemas.ts](../backend/src/agent/toolSchemas.ts))
| Tool | Input (required) | Output | Guardrail |
|---|---|---|---|
| `search_restaurants` | `query` | `internal[]`, `external[]` (OSM, `external_unverified`) | ผลภายนอกไม่ถือเป็นข้อเท็จจริง |
| `get_restaurant_details` | `restaurant_id` | `restaurant` | – |
| `check_duplicate_restaurant` | `name` (+lat/lng) | `is_duplicate`, `matches[]` | – |
| `create_restaurant_draft` | `name, data_source, verified_facts, inferred_or_missing` | `restaurant_id, pending_action_id, status:'draft'` | ห้ามส่งคะแนน (403), ตรวจซ้ำในตัว |
| `update_restaurant` | `restaurant_id, changes, user_instruction` | `restaurant, changed_fields` | ห้ามแก้คะแนน/สถานะ/Tier |
| `get_restaurant_list` | – | `count, restaurants[]` | – |
| `calculate_restaurant_score` | `restaurant_id` หรือ 4 คะแนน | `total_score, suggested_tier` | คำนวณเท่านั้น ไม่บันทึก |
| `update_tier` | `mode` (`single`/`auto_by_score`) | `updated[], skipped_no_score[]` | ใช้คะแนนเจ้าของเท่านั้น |
| `get_restaurant_map_data` | – | `points[]` + ระยะจาก ม.บูรพา | – |
| `publish_restaurant` | `restaurant_id` | `status:'awaiting_owner_approval'` | ไม่เผยแพร่จริง ต้องให้เจ้าของอนุมัติ |

ทุกการเรียก tool ถูกบันทึกลง `agent_logs` (input, output, status: success/blocked/error)
