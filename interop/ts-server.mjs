#!/usr/bin/env node
// A TypeScript SDK server for the Blood clients: tools, a resource, a prompt, and a tool that
// asks for confirmation through elicitation. 2026-07-28 only.
//
//     node ts-server.mjs              # stdio
//     node ts-server.mjs --http PORT  # http://127.0.0.1:PORT/mcp
import { createServer } from 'node:http';
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from '@modelcontextprotocol/node';
import { acceptedContent, createMcpHandler, inputRequired, inputResponse, McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

function build() {
  const server = new McpServer({ name: 'ts-interop-server', version: '2.6.0' });

  server.registerTool(
    'add',
    {
      description: 'Adds two integers',
      inputSchema: z.object({ a: z.number().int(), b: z.number().int() }),
      outputSchema: z.object({ sum: z.number().int() })
    },
    async ({ a, b }) => ({ content: [{ type: 'text', text: String(a + b) }], structuredContent: { sum: a + b } })
  );

  server.registerTool(
    'divide',
    { description: 'Divides a by b', inputSchema: z.object({ a: z.number(), b: z.number() }) },
    async ({ a, b }) =>
      b === 0
        ? { content: [{ type: 'text', text: 'cannot divide by zero' }], isError: true }
        : { content: [{ type: 'text', text: String(a / b) }] }
  );

  server.registerTool(
    'count',
    { description: 'Counts to n, reporting progress', inputSchema: z.object({ n: z.number().int().min(1).max(20) }) },
    async ({ n }, ctx) => {
      const progressToken = ctx.mcpReq._meta?.progressToken;
      for (let i = 1; i <= n; i++) {
        if (progressToken !== undefined) {
          await ctx.mcpReq.notify({
            method: 'notifications/progress',
            params: { progressToken, progress: i, total: n, message: `at ${i}` }
          });
        }
      }
      return { content: [{ type: 'text', text: `counted to ${n}` }] };
    }
  );

  const confirmSchema = z.object({ confirm: z.boolean() });
  server.registerTool(
    'delete_file',
    { description: 'Deletes a file after the user confirms', inputSchema: z.object({ path: z.string() }) },
    async ({ path }, ctx) => {
      const answer = inputResponse(ctx.mcpReq.inputResponses, 'confirm');
      if (answer.kind === 'elicit' && answer.action !== 'accept') {
        return { content: [{ type: 'text', text: `kept ${path} (${answer.action})` }] };
      }
      const confirmed = acceptedContent(ctx.mcpReq.inputResponses, 'confirm', confirmSchema);
      if (confirmed === undefined) {
        return inputRequired({
          inputRequests: { confirm: inputRequired.elicit({ message: `Delete ${path}?`, requestedSchema: confirmSchema }) }
        });
      }
      return { content: [{ type: 'text', text: confirmed.confirm ? `deleted ${path}` : `kept ${path}` }] };
    }
  );

  server.registerResource('notes', 'ts://notes', { mimeType: 'text/plain', description: 'Some notes' }, async uri => ({
    contents: [{ uri: uri.href, mimeType: 'text/plain', text: 'notes from the TypeScript server' }]
  }));

  server.registerPrompt(
    'summarize',
    { description: 'Asks for a summary', argsSchema: z.object({ text: z.string() }) },
    ({ text }) => ({ messages: [{ role: 'user', content: { type: 'text', text: `Summarize:\n\n${text}` } }] })
  );

  return server;
}

const args = process.argv.slice(2);
if (args.length === 0) {
  serveStdio(build, { legacy: 'reject' });
} else if (args.length === 2 && args[0] === '--http') {
  const handler = toNodeHandler(createMcpHandler(build, { legacy: 'reject' }));
  const validateHost = localhostHostValidation();
  const validateOrigin = localhostOriginValidation();
  createServer((req, res) => {
    if (!validateHost(req, res) || !validateOrigin(req, res)) return;
    void handler(req, res);
  }).listen(Number(args[1]), '127.0.0.1');
} else {
  console.error('usage: ts-server.mjs [--http PORT]');
  process.exit(2);
}
