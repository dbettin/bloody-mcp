const examples = [
  { label: 'server/discover', method: 'server/discover', params: {} },
  { label: 'tools/list', method: 'tools/list', params: {} },
  { label: 'tools/call add', method: 'tools/call', params: { name: 'add', arguments: { a: 40, b: 2 } } },
  { label: 'tools/call echo', method: 'tools/call', params: { name: 'echo', arguments: { text: 'hello' } } },
  { label: 'tools/call countdown (progress over SSE)', method: 'tools/call', params: { name: 'countdown', arguments: { n: 3 } }, progress: true },
  { label: 'tools/call add with wrong arguments', method: 'tools/call', params: { name: 'add', arguments: { a: 'forty' } } },
  { label: 'resources/list', method: 'resources/list', params: {} },
  { label: 'resources/read', method: 'resources/read', params: { uri: 'demo://readme' } },
  { label: 'prompts/list', method: 'prompts/list', params: {} },
  { label: 'prompts/get', method: 'prompts/get', params: { name: 'review', arguments: { code: 'fn main() {}' } } },
];

const $ = (id) => document.getElementById(id);
let nextId = 1;

for (const [i, e] of examples.entries()) $('example').add(new Option(e.label, i));

function selected() {
  return examples[Number($('example').value)];
}

function build() {
  const e = selected();
  let params;
  try {
    params = JSON.parse($('params').value || '{}');
  } catch {
    return { error: 'Params are not valid JSON.' };
  }
  const meta = {
    'io.modelcontextprotocol/protocolVersion': '2026-07-28',
    'io.modelcontextprotocol/clientCapabilities': {},
    'io.modelcontextprotocol/clientInfo': { name: 'blood-docs', version: '1.0.0' },
  };
  if (e.progress) meta.progressToken = nextId;
  const body = { jsonrpc: '2.0', id: nextId, method: e.method, params: { _meta: meta, ...params } };
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'MCP-Protocol-Version': '2026-07-28',
    'Mcp-Method': e.method,
  };
  const name = params.name ?? params.uri;
  if (name && ['tools/call', 'prompts/get', 'resources/read'].includes(e.method)) headers['Mcp-Name'] = name;
  const token = $('token').value.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return { body, headers };
}

function show() {
  const r = build();
  if (r.error) {
    $('request').textContent = r.error;
    return;
  }
  const lines = Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`);
  $('request').textContent = `POST /mcp\n${lines.join('\n')}\n\n${JSON.stringify(r.body, null, 2)}`;
}

function pick() {
  $('params').value = JSON.stringify(selected().params, null, 2);
  show();
}

function pretty(text, type) {
  if (type.includes('text/event-stream')) {
    return text
      .split('\n\n')
      .filter((e) => e.trim())
      .map((e) => e.replace(/^data: (.*)$/m, (_, d) => 'data: ' + JSON.stringify(JSON.parse(d), null, 2)))
      .join('\n\n');
  }
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text || '(empty body)';
  }
}

async function send() {
  const r = build();
  if (r.error) return;
  $('send').disabled = true;
  $('status').textContent = 'sending…';
  try {
    const res = await fetch('/mcp', { method: 'POST', headers: r.headers, body: JSON.stringify(r.body) });
    const type = res.headers.get('content-type') ?? '';
    const challenge = res.headers.get('www-authenticate');
    $('status').textContent = `HTTP ${res.status} · ${type || 'no body'}`;
    $('response').textContent = (challenge ? `WWW-Authenticate: ${challenge}\n\n` : '') + pretty(await res.text(), type);
  } catch (err) {
    $('status').textContent = '';
    $('response').textContent = `Could not reach /mcp: ${err.message}. Start the demo server and node site/serve.mjs.`;
  }
  nextId++;
  $('send').disabled = false;
}

$('example').addEventListener('change', pick);
$('params').addEventListener('input', show);
$('token').addEventListener('input', show);
$('send').addEventListener('click', send);
pick();
