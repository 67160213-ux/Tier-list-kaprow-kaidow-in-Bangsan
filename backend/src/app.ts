import cors from 'cors';
import express from 'express';
import { NongKrokAgent } from './agent/nongKrok.js';
import { env } from './config/env.js';
import { createRepository } from './db/index.js';
import { DatabaseRepository } from './db/repository.js';
import { rateLimiter, securityHeaders } from './middleware/rateLimit.js';
import { createAdminRouter } from './routes/admin.js';
import { createAgentRouter, createOpenBotRouter } from './routes/openbot.js';
import { createRestaurantsRouter } from './routes/restaurants.js';
import { createTiersRouter } from './routes/tiers.js';
import { createMcpRouter } from './routes/mcp.js';

export function createApp(repo: DatabaseRepository = createRepository()) {
  const app = express();
  const agent = new NongKrokAgent(repo);

  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((s) => s.trim()),
    })
  );
  app.use(express.json({ limit: '200kb' }));
  app.use('/api', rateLimiter(env.NODE_ENV === 'test' ? 10_000 : 200));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      storageMode: repo.mode,
      llmProvider: agent.providerName,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/restaurants', createRestaurantsRouter(repo));
  app.use('/api/tiers', createTiersRouter(repo));
  app.use('/api/admin', createAdminRouter(repo));
  app.use('/api/agent', createAgentRouter(repo, agent));
  app.use('/api/openbot', createOpenBotRouter(repo, agent));

  app.use('/mcp', createMcpRouter(repo));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'ไม่พบ endpoint' }));
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(400).json({ error: err.message || 'คำขอไม่ถูกต้อง' });
  });

  return app;
}
