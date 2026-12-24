// The `add` tool from examples/demo-server, served over Streamable HTTP with the TypeScript SDK.
// Usage: node server.mjs PORT
import { createServer } from 'node:http';
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'ts-bench', version: '0.1.0' });
  server.registerTool(
    'add',
    {
      description: 'Adds two integers',
      inputSchema: z.object({ a: z.number().int(), b: z.number().int() }),
      outputSchema: z.object({ sum: z.number().int() }),
      annotations: { readOnlyHint: true }
    },
    async ({ a, b }) => {
      const sum = { sum: a + b };
      return { content: [{ type: 'text', text: JSON.stringify(sum) }], structuredContent: sum };
    }
  );
  return server;
});

const nodeHandler = toNodeHandler(handler);
const validateHost = localhostHostValidation();
const validateOrigin = localhostOriginValidation();
createServer((req, res) => {
  if (!validateHost(req, res) || !validateOrigin(req, res)) return;
  void nodeHandler(req, res);
}).listen(Number(process.argv[2] ?? 8000), '127.0.0.1');
