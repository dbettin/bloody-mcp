// The Blood stdio_client and http_client against a TypeScript SDK server (ts-server.mjs).
// Needs INTEROP_BIN, the directory run.sh builds the clients into.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { after, before, describe, test } from 'node:test';
import { bin, run, startHttp } from './helpers.mjs';

const tsServer = fileURLToPath(new URL('./ts-server.mjs', import.meta.url));
const accept = { MCP_ELICIT: '{"action":"accept","content":{"confirm":true}}' };
const decline = { MCP_ELICIT: '{"action":"decline"}' };

const listing = [
  'server: ts-interop-server 2.6.0 (protocol 2026-07-28)',
  'tool: add',
  'tool: divide',
  'tool: count',
  'tool: delete_file',
  'resource: ts://notes',
  'prompt: summarize'
];

function lines(out) {
  return out.stdout.trimEnd().split('\n');
}

function ok(out) {
  assert.equal(out.code, 0, `exit ${out.code}\nstdout:\n${out.stdout}\nstderr:\n${out.stderr}`);
  return lines(out);
}

describe('stdio_client -> TS server over stdio', () => {
  const client = (args, env) => run(bin('stdio_client'), [tsServer, ...args], env);

  test('discovers and lists tools, resources and prompts', async () => {
    const got = ok(await client([])).map(l => l.replace(/^(tool: [^:]+):.*$/, '$1'));
    assert.deepEqual(got, listing);
  });

  test('calls a tool with structuredContent', async () => {
    const got = ok(await client(['add', '{"a":40,"b":2}']));
    assert.deepEqual(got.slice(-2), ['result: 42', 'structured: {"sum":42}']);
  });

  test('reports a tool error', async () => {
    assert.equal(ok(await client(['divide', '{"a":1,"b":0}'])).at(-1), 'error: cannot divide by zero');
  });

  test('answers elicitation and retries', async () => {
    assert.equal(ok(await client(['delete_file', '{"path":"a.txt"}'], accept)).at(-1), 'result: deleted a.txt');
    assert.equal(ok(await client(['delete_file', '{"path":"a.txt"}'], decline)).at(-1), 'result: kept a.txt (decline)');
  });

  test('without the elicitation capability the server refuses', async () => {
    const out = await client(['delete_file', '{"path":"a.txt"}']);
    assert.equal(out.code, 1);
    assert.match(out.stderr, /code -32021/);
  });
});

describe('http_client -> TS server over Streamable HTTP', () => {
  let server;
  const client = (args, env) => run(bin('http_client'), [server.url, ...args], env);

  before(async () => {
    server = await startHttp([process.execPath, tsServer, '--http']);
  });

  after(async () => {
    await server?.stop();
  });

  test('discovers and lists tools, resources and prompts', async () => {
    assert.deepEqual(ok(await client([])), listing);
  });

  test('calls a tool', async () => {
    assert.equal(ok(await client(['add', '{"a":40,"b":2}'])).at(-1), 'result: 42');
  });

  test('reports a tool error', async () => {
    assert.equal(ok(await client(['divide', '{"a":1,"b":0}'])).at(-1), 'error: cannot divide by zero');
  });

  test('prints progress notifications', async () => {
    assert.deepEqual(ok(await client(['count', '{"n":3}'])).slice(listing.length), [
      'progress: 1.0/3.0 at 1',
      'progress: 2.0/3.0 at 2',
      'progress: 3.0/3.0 at 3',
      'result: counted to 3'
    ]);
  });

  test('answers elicitation and retries', async () => {
    assert.equal(ok(await client(['delete_file', '{"path":"b.txt"}'], accept)).at(-1), 'result: deleted b.txt');
    assert.equal(ok(await client(['delete_file', '{"path":"b.txt"}'], decline)).at(-1), 'result: kept b.txt (decline)');
  });

  test('without the elicitation capability the server refuses', async () => {
    const out = await client(['delete_file', '{"path":"b.txt"}']);
    assert.equal(out.code, 1);
    assert.match(out.stderr, /code -32021/);
  });
});
