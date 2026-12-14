import { Router } from 'express';
import { z } from 'zod';
import { NongKrokAgent, getSession } from '../agent/nongKrok.js';
import { NONG_KROK_TOOLS } from '../agent/toolSchemas.js';
import { executeTool } from '../agent/tools.js';
import { DatabaseRepository } from '../db/repository.js';
import { requireOpenBotOrAdminAuth } from '../middleware/auth.js';

const ChatSchema = z.object({
  message: z.string().min(1).max(2000),
  sessionId: z.string().min(1).max(120).regex(/^[\w\-:.]+$/),
});

const ToolCallSchema = z.object({
  sessionId: z.string().min(1).max(120).regex(/^[\w\-:.]+$/).default('openbot-default'),
  arguments: z.record(z.unknown()).default({}),
});

/** Web chat UI → Nong Krok agent */
export function createAgentRouter(repo: DatabaseRepository, agent: NongKrokAgent): Router {
  const router = Router();
  router.post('/chat', requireOpenBotOrAdminAuth, async (req, res) => {
    const parsed = ChatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'ข้อความหรือ sessionId ไม่ถูกต้อง' });
      return;
    }
    try {
      res.json(await agent.chat(parsed.data.message, parsed.data.sessionId));
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });
  return router;
}

/** OpenBot runtime → Backend Tool Gateway (agent never touches DB directly) */
export function createOpenBotRouter(repo: DatabaseRepository, agent: NongKrokAgent): Router {
  const router = Router();
  router.use(requireOpenBotOrAdminAuth);

  router.get('/manifest', (_req, res) => {
    res.json({
      agent: 'nong-krok',
      display_name: 'น้องกรอก',
      version: '1.0.0',
      tools: NONG_KROK_TOOLS,
    });
  });

  router.get('/tools', (_req, res) => {
    res.json({ tools: NONG_KROK_TOOLS });
  });

  router.post('/tools/:toolName', async (req, res) => {
    const tool = NONG_KROK_TOOLS.find((t) => t.name === req.params.toolName);
    if (!tool) {
      res.status(404).json({ ok: false, error: `ไม่พบ tool: ${req.params.toolName}` });
      return;
    }
    const parsed = ToolCallSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: 'รูปแบบคำขอไม่ถูกต้อง' });
      return;
    }
    const output = await executeTool(tool.name, parsed.data.arguments, {
      repo,
      sessionId: parsed.data.sessionId,
      actor: 'openbot',
    });
    res.status(output.ok === false && output.blocked ? 403 : 200).json(output);
  });

  /** Full conversational endpoint for OpenBot (summary returned to OpenBot) */
  router.post('/chat', async (req, res) => {
    const parsed = ChatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'ข้อความหรือ sessionId ไม่ถูกต้อง' });
      return;
    }
    res.json(await agent.chat(parsed.data.message, parsed.data.sessionId));
  });

  router.get('/sessions/:sessionId/context', (req, res) => {
    const s = getSession(req.params.sessionId);
    res.json({ sessionId: req.params.sessionId, turns: s.turns, lastRestaurantId: s.lastRestaurantId ?? null });
  });

  return router;
}
