import { Router } from 'express';
import { z } from 'zod';
import { DatabaseRepository } from '../db/repository.js';
import { requireAdminAuth } from '../middleware/auth.js';

const ReviewDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  tier: z.enum(['S', 'A', 'B', 'C', 'D', 'UNRANKED']).optional(),
  scores: z
    .object({
      krapao_score: z.number().min(0).max(10),
      crispy_pork_score: z.number().min(0).max(10),
      fried_egg_score: z.number().min(0).max(10),
      value_score: z.number().min(0).max(10),
    })
    .optional(),
  review_note: z.string().max(500).optional(),
});

export function createAdminRouter(repo: DatabaseRepository): Router {
  const router = Router();

  router.get('/overview', requireAdminAuth, async (_req, res) => {
    try {
      const [pendingActions, agentLogs, history] = await Promise.all([
        repo.listPendingActions(),
        repo.listAgentLogs(50),
        repo.listTierHistory(),
      ]);
      res.json({ pendingActions, agentLogs, history });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/pending-actions/:id/review', requireAdminAuth, async (req, res) => {
    const parsed = ReviewDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'ข้อมูลการอนุมัติไม่ถูกต้อง' });
      return;
    }

    try {
      const action = await repo.getPendingActionById(req.params.id);
      if (!action) {
        res.status(404).json({ error: 'ไม่พบรายการรออนุมัติ' });
        return;
      }
      if (action.status !== 'pending') {
        res.status(400).json({ error: `รายการนี้ถูก ${action.status} ไปแล้ว` });
        return;
      }

      if (parsed.data.decision === 'reject') {
        await repo.updatePendingActionStatus(action.id, 'rejected', parsed.data.review_note);
        if (action.restaurant_id) {
          await repo.updateRestaurant(action.restaurant_id, { status: 'archived' }, 'admin');
        }
        await repo.logAgentAction({
          session_id: action.session_id,
          agent_name: 'owner-admin',
          action_type: 'REJECT_DRAFT',
          tool_name: 'publish_restaurant',
          input_payload: { action_id: action.id },
          output_payload: { status: 'rejected' },
          status: 'success',
          message: `เจ้าของเว็บไซต์ปฏิเสธ Draft ร้าน ID ${action.restaurant_id}`,
        });
        res.json({ status: 'rejected' });
        return;
      }

      // Approve & Publish
      if (!action.restaurant_id) {
        res.status(400).json({ error: 'ไม่พบ restaurant_id ที่เชื่อมกับรายการนี้' });
        return;
      }

      const published = await repo.updateRestaurant(
        action.restaurant_id,
        {
          status: 'published',
          tier: parsed.data.tier || 'B',
          scores: parsed.data.scores
            ? { ...parsed.data.scores, scored_by: 'owner' }
            : undefined,
        },
        'admin'
      );

      await repo.updatePendingActionStatus(action.id, 'approved', parsed.data.review_note);
      await repo.logAgentAction({
        session_id: action.session_id,
        agent_name: 'owner-admin',
        action_type: 'APPROVE_AND_PUBLISH',
        tool_name: 'publish_restaurant',
        input_payload: { action_id: action.id, restaurant_id: published.id },
        output_payload: { status: 'published', tier: published.tier, total_score: published.scores.total_score },
        status: 'success',
        message: `เจ้าของเว็บไซต์อนุมัติเผยแพร่ร้าน "${published.name}" ขึ้นสู่บอร์ด (${published.tier} Tier)`,
      });

      res.json({ status: 'approved', restaurant: published });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  return router;
}
