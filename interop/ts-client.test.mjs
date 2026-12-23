// The TypeScript SDK client against the Blood demo and conformance servers.
// Needs INTEROP_BIN, the directory run.sh builds the servers into.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { Client, ProtocolError, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { SkillsClient } from '@modelcontextprotocol/client/ext/skills';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { bin, startHttp } from './helpers.mjs';

const info = { name: 'ts-interop', version: '1.0.0' };

function newClient(mode) {
  return new Client(info, { versionNegotiation: { mode } });
}

const transports = {
  stdio: async () => ({ transport: new StdioClientTransport({ command: bin('demo_server') }), stop: async () => {} }),
  http: async () => {
    const server = await startHttp([bin('demo_server'), '--http']);
    return { transport: new StreamableHTTPClientTransport(new URL(server.url)), stop: server.stop };
  }
};

for (const [name, open] of Object.entries(transports)) {
  for (const mode of ['auto', { pin: '2026-07-28' }]) {
    const label = typeof mode === 'string' ? `mode ${mode}` : `pinned ${mode.pin}`;
    describe(`TS client -> demo_server over ${name}, ${label}`, () => {
      let client;
      let stop;

      before(async () => {
        const opened = await open();
        stop = opened.stop;
        client = newClient(mode);
        await client.connect(opened.transport);
      });

      after(async () => {
        await client?.close();
        await stop?.();
      });

      test('negotiates 2026-07-28 through server/discover', async () => {
        assert.equal(client.getNegotiatedProtocolVersion(), '2026-07-28');
        assert.equal(client.getServerVersion()?.name, 'blood-demo');
        const found = await client.discover();
        assert.ok(found.supportedVersions.includes('2026-07-28'));
        assert.ok(found.capabilities.tools);
        assert.match(found.instructions ?? '', /echo/);
      });

      test('tools/list', async () => {
        const { tools } = await client.listTools();
        const names = tools.map(t => t.name);
        for (const want of ['echo', 'add', 'countdown', 'flip']) assert.ok(names.includes(want), `missing ${want} in ${names}`);
        const add = tools.find(t => t.name === 'add');
        assert.equal(add.outputSchema?.properties?.sum?.type, 'integer');
        assert.equal(add.annotations?.readOnlyHint, true);
      });

      test('tools/call with text and structuredContent', async () => {
        const echo = await client.callTool({ name: 'echo', arguments: { text: 'hello' } });
        assert.deepEqual(echo.content, [{ type: 'text', text: 'hello' }]);
        const add = await client.callTool({ name: 'add', arguments: { a: 40, b: 2 } });
        assert.deepEqual(add.structuredContent, { sum: 42 });
        assert.notEqual(add.isError, true);
      });

      test('tools/call returning a tool error', async () => {
        const result = await client.callTool({ name: 'echo', arguments: { text: '' } });
        assert.equal(result.isError, true);
        assert.match(result.content[0].text, /empty/);
      });

      test('tools/call of an unknown tool is a protocol error', async () => {
        await assert.rejects(client.callTool({ name: 'nope', arguments: {} }), err => {
          assert.ok(err instanceof ProtocolError, String(err));
          return true;
        });
      });

      test('resources/list and resources/read', async () => {
        const { resources } = await client.listResources();
        assert.deepEqual(resources.map(r => r.uri), ['demo://readme', 'demo://clock']);
        const read = await client.readResource({ uri: 'demo://readme' });
        assert.equal(read.contents[0].mimeType, 'text/markdown');
        assert.match(read.contents[0].text, /^# Blood MCP demo/);
        const clock = await client.readResource({ uri: 'demo://clock' });
        assert.match(clock.contents[0].text, /^\d{4}-\d{2}-\d{2}T/);
      });

      test('prompts/list and prompts/get', async () => {
        const { prompts } = await client.listPrompts();
        assert.equal(prompts[0].name, 'review');
        const prompt = await client.getPrompt({ name: 'review', arguments: { code: 'x = 1' } });
        assert.equal(prompt.messages[0].role, 'user');
        assert.match(prompt.messages[0].content.text, /x = 1/);
      });

      test('progress notifications from countdown', async () => {
        const seen = [];
        const result = await client.callTool({ name: 'countdown', arguments: { n: 3 } }, { onprogress: p => seen.push(p) });
        assert.deepEqual(
          seen.map(p => [p.progress, p.total, p.message]),
          [
            [1, 3, 'step 1/3'],
            [2, 3, 'step 2/3'],
            [3, 3, 'step 3/3']
          ]
        );
        assert.equal(result.content[0].text, 'counted down from 3');
      });

      test('subscriptions/listen delivers tools/list_changed after flip', async () => {
        let changed;
        const notified = new Promise(resolve => (changed = resolve));
        client.setNotificationHandler('notifications/tools/list_changed', () => changed());
        const subscription = await client.listen({ toolsListChanged: true });
        try {
          assert.equal(subscription.honoredFilter.toolsListChanged, true);
          const before = (await client.listTools()).tools.some(t => t.name === 'farewell');
          await client.callTool({ name: 'flip', arguments: {} });
          await withTimeout(notified, 5000, 'no notifications/tools/list_changed');
          const afterFlip = (await client.listTools()).tools.some(t => t.name === 'farewell');
          assert.equal(afterFlip, !before);
        } finally {
          await subscription.close();
          client.removeNotificationHandler('notifications/tools/list_changed');
        }
      });
    });
  }
}

describe('TS skills client -> conformance_server over http', () => {
  let client;
  let server;

  before(async () => {
    server = await startHttp([bin('conformance_server'), '--http']);
    client = newClient('auto');
    await client.connect(new StreamableHTTPClientTransport(new URL(server.url)));
  });

  after(async () => {
    await client?.close();
    await server?.stop();
  });

  test('lists, gets and reads skills with verified digests', async () => {
    const skills = new SkillsClient(client);
    assert.equal(skills.supported, true);
    const listing = await skills.list();
    const names = listing.skills.map(s => s.frontmatter.name).sort();
    assert.deepEqual(names, ['pdf-processing', 'refunds']);
    const pdf = listing.skills.find(s => s.frontmatter.name === 'pdf-processing');
    const got = await skills.get(pdf.uri);
    assert.equal(got.skill.frontmatter.name, 'pdf-processing');
    const manifest = await skills.read(pdf);
    assert.equal(manifest.verified, true);
    assert.equal(manifest.frontmatter?.name, 'pdf-processing');
    assert.match(manifest.body ?? '', /# PDF processing/);
    const forms = await skills.read(pdf, 'references/FORMS.md');
    assert.equal(forms.verified, true);
    assert.match(forms.text ?? '', /# Forms/);
  });
});

function withTimeout(promise, ms, message) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => (timer = setTimeout(() => reject(new Error(message)), ms)))
  ]);
}
