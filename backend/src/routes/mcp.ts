import { Router } from 'express';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { NONG_KROK_TOOLS } from '../agent/toolSchemas.js';
import { executeTool } from '../agent/tools.js';
import { DatabaseRepository } from '../db/repository.js';
import { requireOpenBotOrAdminAuth } from '../middleware/auth.js';

/**
 * MCP (Model Context Protocol) endpoint — Streamable HTTP, stateless.
 * OpenBot (or any MCP client) connects to POST /mcp with header x-openbot-key
 * and gets all 10 nong-krok tools. Every call goes through executeTool (guardrails + audit log).
 */
function buildServer(repo: DatabaseRepository, sessionId: string) {
  const server = new Server(
    { name: 'nong-krok', version: '1.0.0' },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: NONG_KROK_TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: { type: 'object', ...(t.input_schema as Record<string, unknown>) },
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const name = req.params.name;
    if (!NONG_KROK_TOOLS.some((t) => t.name === name)) {
      return { isError: true, content: [{ type: 'text', text: `ไม่พบ tool: ${name}` }] };
    }
    const output = await executeTool(name, (req.params.arguments || {}) as Record<string, unknown>, {
      repo,
      sessionId,
      actor: 'openbot',
    });
    return {
      isError: output.ok === false,
      content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
    };
  });

  return server;
}

export function createMcpRouter(repo: DatabaseRepository): Router {
  const router = Router();
  router.use(requireOpenBotOrAdminAuth);

  router.post('/', async (req, res) => {
    const sessionId = String(req.headers['x-session-id'] || req.headers['mcp-session-id'] || 'openbot-mcp')
      .replace(/[^\w\-:.]/g, '')
      .slice(0, 120);
    const server = buildServer(repo, sessionId || 'openbot-mcp');
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => {
      transport.close();
      server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: (err as Error).message }, id: null });
      }
    }
  });

  const notAllowed = (_req: unknown, res: { status: (n: number) => { json: (b: unknown) => void } }) =>
    res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed (stateless MCP)' }, id: null });
  router.get('/', notAllowed);
  router.delete('/', notAllowed);

  return router;
}
