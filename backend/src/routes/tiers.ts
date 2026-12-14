import { Router } from 'express';
import { z } from 'zod';
import { DatabaseRepository } from '../db/repository.js';
import { requireAdminAuth } from '../middleware/auth.js';

const BatchRankingsSchema = z.object({
  rankings: z.array(
    z.object({
      restaurant_id: z.string().min(1),
      tier: z.enum(['S', 'A', 'B', 'C', 'D', 'UNRANKED']),
      rank_order: z.number().int().min(0),
    })
  ),
  reason: z.string().max(300).default('บันทึกจากบอร์ด Tier List'),
});

export function createTiersRouter(repo: DatabaseRepository): Router {
  const router = Router();

  router.get('/history', async (_req, res) => {
    try {
      const history = await repo.listTierHistory();
      res.json({ history });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.put('/rankings', requireAdminAuth, async (req, res) => {
    const parsed = BatchRankingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'ข้อมูลอันดับ Tier ไม่ถูกต้อง' });
      return;
    }

    try {
      const result = await repo.saveBatchTierRankings(
        parsed.data.rankings,
        'board_ui',
        parsed.data.reason
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  return router;
}
