/**
 * OpenBot Tool definitions for agent "nong-krok".
 * Every tool has an explicit JSON Schema for input and output.
 * Agent NEVER touches the database directly — tools execute through the Backend API layer.
 */
const TierEnum = { type: 'string', enum: ['S', 'A', 'B', 'C', 'D', 'UNRANKED'] };

const RestaurantSummary = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    address: { type: 'string' },
    price_range: { type: 'string' },
    tier: TierEnum,
    status: { type: 'string', enum: ['draft', 'published', 'archived'] },
    total_score: { type: ['number', 'null'] },
    latitude: { type: ['number', 'null'] },
    longitude: { type: ['number', 'null'] },
    data_source: { type: 'string' },
  },
  required: ['id', 'name', 'tier', 'status'],
};

const ErrorShape = {
  type: 'object',
  properties: { ok: { const: false }, error: { type: 'string' } },
};

export interface ToolSchema {
  name: string;
  description: string;
  requiresOwnerApproval: boolean;
  input_schema: Record<string, unknown>;
  output_schema: Record<string, unknown>;
}

export const NONG_KROK_TOOLS: ToolSchema[] = [
  {
    name: 'search_restaurants',
    description:
      'ค้นหาร้านในฐานข้อมูล และ (ถ้าเปิดใช้) ค้นหาสถานที่จริงจาก OpenStreetMap ในเขตบางแสน ผลจาก OSM เป็น "ข้อมูลภายนอกที่ต้องตรวจสอบ" ไม่ใช่ข้อมูลยืนยัน',
    requiresOwnerApproval: false,
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', minLength: 1, maxLength: 120 },
        limit: { type: 'integer', minimum: 1, maximum: 20, default: 5 },
        include_external: { type: 'boolean', default: true },
      },
      required: ['query'],
    },
    output_schema: {
      type: 'object',
      properties: {
        ok: { const: true },
        internal: { type: 'array', items: RestaurantSummary },
        external: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              address: { type: 'string' },
              latitude: { type: 'number' },
              longitude: { type: 'number' },
              source: { type: 'string' },
              verification: { const: 'external_unverified' },
            },
          },
        },
        note: { type: 'string' },
      },
    },
  },
  {
    name: 'get_restaurant_details',
    description: 'อ่านรายละเอียดร้านเต็มรูปแบบจากฐานข้อมูลด้วย restaurant_id',
    requiresOwnerApproval: false,
    input_schema: {
      type: 'object',
      properties: { restaurant_id: { type: 'string' } },
      required: ['restaurant_id'],
    },
    output_schema: {
      oneOf: [
        { type: 'object', properties: { ok: { const: true }, restaurant: { type: 'object' } } },
        ErrorShape,
      ],
    },
  },
  {
    name: 'check_duplicate_restaurant',
    description: 'ตรวจสอบร้านซ้ำด้วยความคล้ายของชื่อ (normalized Dice) และระยะห่างพิกัด (Haversine) — ต้องเรียกก่อน create_restaurant_draft ทุกครั้ง',
    requiresOwnerApproval: false,
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', minLength: 2 },
        latitude: { type: ['number', 'null'] },
        longitude: { type: ['number', 'null'] },
      },
      required: ['name'],
    },
    output_schema: {
      type: 'object',
      properties: {
        ok: { const: true },
        is_duplicate: { type: 'boolean' },
        matches: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              restaurant_id: { type: 'string' },
              name: { type: 'string' },
              status: { type: 'string' },
              similarity: { type: 'number' },
              distance_meters: { type: ['number', 'null'] },
              reason: { type: 'string' },
            },
          },
        },
      },
    },
  },
  {
    name: 'create_restaurant_draft',
    description:
      'สร้างร้านใหม่สถานะ draft (ไม่แสดงบนเว็บ) พร้อมคิวรออนุมัติ ห้ามส่งคะแนน ห้ามแต่งข้อมูล ต้องระบุ data_source และแยก verified_facts / inferred_or_missing',
    requiresOwnerApproval: true,
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', minLength: 2 },
        address: { type: 'string' },
        price_range: { type: 'string' },
        price_min: { type: ['integer', 'null'] },
        price_max: { type: ['integer', 'null'] },
        latitude: { type: ['number', 'null'] },
        longitude: { type: ['number', 'null'] },
        opening_hours: { type: ['string', 'null'] },
        google_maps_url: { type: 'string' },
        data_source: { type: 'string', minLength: 2 },
        verified_facts: { type: 'array', items: { type: 'string' } },
        inferred_or_missing: { type: 'array', items: { type: 'string' } },
      },
      required: ['name', 'data_source', 'verified_facts', 'inferred_or_missing'],
      not: { required: ['scores'] },
    },
    output_schema: {
      oneOf: [
        {
          type: 'object',
          properties: {
            ok: { const: true },
            restaurant_id: { type: 'string' },
            pending_action_id: { type: 'string' },
            status: { const: 'draft' },
          },
        },
        {
          type: 'object',
          properties: { ok: { const: false }, error: { type: 'string' }, matches: { type: 'array' } },
        },
      ],
    },
  },
  {
    name: 'update_restaurant',
    description:
      'แก้ไขข้อมูลร้าน (ราคา ที่อยู่ เวลา พิกัด บันทึก) ตามคำสั่งชัดเจนของผู้ใช้เท่านั้น — ห้ามแก้คะแนนผ่าน tool นี้',
    requiresOwnerApproval: false,
    input_schema: {
      type: 'object',
      properties: {
        restaurant_id: { type: 'string' },
        changes: {
          type: 'object',
          properties: {
            price_range: { type: 'string' },
            price_min: { type: ['integer', 'null'] },
            price_max: { type: ['integer', 'null'] },
            address: { type: 'string' },
            opening_hours: { type: ['string', 'null'] },
            latitude: { type: ['number', 'null'] },
            longitude: { type: ['number', 'null'] },
            google_maps_url: { type: 'string' },
            personal_notes: { type: 'string' },
          },
          additionalProperties: false,
        },
        user_instruction: { type: 'string', description: 'ข้อความคำสั่งต้นฉบับของผู้ใช้ (เก็บใน audit log)' },
      },
      required: ['restaurant_id', 'changes', 'user_instruction'],
    },
    output_schema: {
      oneOf: [
        { type: 'object', properties: { ok: { const: true }, restaurant: RestaurantSummary, changed_fields: { type: 'array' } } },
        ErrorShape,
      ],
    },
  },
  {
    name: 'get_restaurant_list',
    description: 'อ่านรายการร้านทั้งหมด กรองตาม tier/สถานะได้',
    requiresOwnerApproval: false,
    input_schema: {
      type: 'object',
      properties: {
        tier: TierEnum,
        include_drafts: { type: 'boolean', default: false },
        sort_by: { type: 'string', enum: ['rank', 'total_score'], default: 'rank' },
      },
    },
    output_schema: {
      type: 'object',
      properties: { ok: { const: true }, count: { type: 'integer' }, restaurants: { type: 'array', items: RestaurantSummary } },
    },
  },
  {
    name: 'calculate_restaurant_score',
    description:
      'คำนวณคะแนนรวมด้วยสูตรมาตรฐาน (30/30/25/15) จากคะแนนที่เจ้าของให้ไว้แล้วเท่านั้น — คำนวณอย่างเดียว ไม่บันทึก',
    requiresOwnerApproval: false,
    input_schema: {
      type: 'object',
      properties: {
        restaurant_id: { type: 'string' },
        krapao_score: { type: 'number', minimum: 0, maximum: 10 },
        crispy_pork_score: { type: 'number', minimum: 0, maximum: 10 },
        fried_egg_score: { type: 'number', minimum: 0, maximum: 10 },
        value_score: { type: 'number', minimum: 0, maximum: 10 },
      },
    },
    output_schema: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        total_score: { type: ['number', 'null'] },
        formula: { type: 'string' },
        suggested_tier: TierEnum,
        source: { type: 'string', enum: ['owner_scores_in_db', 'owner_provided_in_message'] },
      },
    },
  },
  {
    name: 'update_tier',
    description:
      'ย้าย Tier ของร้าน หรือจัดอันดับทุกร้านตามคะแนนรวม (mode=auto_by_score) ใช้เฉพาะคะแนนที่เจ้าของให้ ร้านที่ไม่มีคะแนนจะไม่ถูกย้าย',
    requiresOwnerApproval: false,
    input_schema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['single', 'auto_by_score'] },
        restaurant_id: { type: 'string' },
        tier: TierEnum,
        reason: { type: 'string' },
      },
      required: ['mode'],
    },
    output_schema: {
      type: 'object',
      properties: {
        ok: { const: true },
        updated: { type: 'array', items: { type: 'object', properties: { restaurant_id: { type: 'string' }, name: { type: 'string' }, tier: TierEnum } } },
        skipped_no_score: { type: 'array', items: { type: 'string' } },
        updatedAt: { type: 'string' },
      },
    },
  },
  {
    name: 'get_restaurant_map_data',
    description: 'อ่านพิกัดร้านสำหรับแผนที่ พร้อมระยะทางจาก ม.บูรพา (กม.)',
    requiresOwnerApproval: false,
    input_schema: {
      type: 'object',
      properties: {
        tier: TierEnum,
        near_burapha_km: { type: 'number', minimum: 0.1, maximum: 20 },
      },
    },
    output_schema: {
      type: 'object',
      properties: {
        ok: { const: true },
        points: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              tier: TierEnum,
              latitude: { type: 'number' },
              longitude: { type: 'number' },
              distance_from_burapha_km: { type: 'number' },
              google_maps_url: { type: 'string' },
            },
          },
        },
      },
    },
  },
  {
    name: 'publish_restaurant',
    description:
      'ขอเผยแพร่ร้าน — Agent ทำได้เพียงส่งคำขอเข้าคิว (PUBLISH pending) เท่านั้น การเผยแพร่จริงต้องให้เจ้าของกดอนุมัติใน Admin Dashboard',
    requiresOwnerApproval: true,
    input_schema: {
      type: 'object',
      properties: { restaurant_id: { type: 'string' }, note: { type: 'string' } },
      required: ['restaurant_id'],
    },
    output_schema: {
      oneOf: [
        {
          type: 'object',
          properties: {
            ok: { const: true },
            pending_action_id: { type: 'string' },
            status: { const: 'awaiting_owner_approval' },
          },
        },
        ErrorShape,
      ],
    },
  },
];
