// Builds the docs site into site/dist from README.md and docs/*.md.
//   node site/build.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'dist');

const pages = [
  { file: 'README.md', slug: 'index', title: 'Overview' },
  { file: 'docs/installation.md', slug: 'installation', title: 'Installation' },
  { file: 'docs/servers.md', slug: 'servers', title: 'Servers' },
  { file: 'docs/clients.md', slug: 'clients', title: 'Clients' },
  { file: 'docs/http.md', slug: 'http', title: 'HTTP and authorization' },
  { file: 'docs/extensions.md', slug: 'extensions', title: 'Extensions' },
  { file: 'docs/testing.md', slug: 'testing', title: 'Testing' },
  { file: 'docs/benchmarks.md', slug: 'benchmarks', title: 'Benchmarks' },
];

// Bar charts for the first table on the benchmarks page: one per column named here.
const charts = [
  { column: 'req/s (32 conn)', label: 'Requests per second, 32 connections', more: 'higher is better' },
  { column: 'peak RSS MB', label: 'Peak memory, MB', more: 'lower is better' },
];

function bars(md) {
  const lines = md.split('\n');
  const start = lines.findIndex((l) => l.startsWith('|'));
  const end = lines.findIndex((l, i) => i > start && !l.startsWith('|'));
  const rows = lines.slice(start, end);
  const cells = (r) => r.slice(1, -1).split(' | ').map((c) => c.trim());
  const head = cells(rows[0]);
  const data = rows.slice(2).map(cells);
  return charts
    .map(({ column, label, more }) => {
      const i = head.indexOf(column);
      const values = data.map((r) => Number(r[i]));
      const max = Math.max(...values);
      const lines = data.map((r, k) => {
        const [name, who] = r[0].split(' (');
        const cls = name.startsWith('Blood') ? ' blood' : '';
        return `<div class="bench-row${cls}"><span>${escape(name)}${who ? ` <span class="who">(${escape(who)}</span>` : ''}</span><div class="bench-bar"><i style="width:${((values[k] / max) * 100).toFixed(1)}%"></i></div><b>${r[i]}</b></div>`;
      });
      return `<div class="bench"><p><strong>${escape(label)}</strong>, ${more}</p>${lines.join('')}</div>`;
    })
    .join('\n');
}

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function link(href) {
  if (/^https?:/.test(href)) return href;
  href = href.replace(/^(\.\.\/)+/, '');
  const m = href.match(/^(?:docs\/)?([a-z-]+)\.md(#.*)?$/);
  if (m) return `${m[1]}.html${m[2] ?? ''}`;
  return `https://github.com/dbettin/bloody-mcp/blob/main/${href}`;
}

function inline(text) {
  const codes = [];
  text = text.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  text = escape(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, h) => `<a href="${link(h)}">${t}</a>`);
  return text.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escape(codes[i])}</code>`);
}

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function render(md) {
  const lines = md.split('\n');
  const html = [];
  const toc = [];
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const body = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) body.push(lines[i]);
      i++;
      html.push(`<pre><code class="lang-${lang === 'rust' ? 'blood' : lang}">${escape(body.join('\n'))}</code></pre>`);
    } else if (/^#{1,3} /.test(line)) {
      const level = line.indexOf(' ');
      const text = line.slice(level + 1);
      if (level > 1) {
        const id = slugify(text);
        if (level === 2) toc.push({ id, text });
        html.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
      }
      i++;
    } else if (line.startsWith('|')) {
      const rows = [];
      for (; i < lines.length && lines[i].startsWith('|'); i++) rows.push(lines[i]);
      const cells = (r) => r.slice(1, -1).split(' | ').map((c) => c.trim());
      html.push('<table><thead><tr>' + cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>');
      for (const r of rows.slice(2)) html.push('<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>');
      html.push('</tbody></table>');
    } else if (line.startsWith('- ')) {
      const items = [];
      for (; i < lines.length && (lines[i].startsWith('- ') || lines[i].startsWith('  ')); i++) {
        if (lines[i].startsWith('- ')) items.push(lines[i].slice(2));
        else items[items.length - 1] += ' ' + lines[i].trim();
      }
      html.push('<ul>' + items.map((t) => `<li>${inline(t)}</li>`).join('') + '</ul>');
    } else if (line.startsWith('<')) {
      for (; i < lines.length && lines[i].trim() !== ''; i++);
    } else if (line.trim() === '') {
      i++;
    } else {
      const para = [];
      for (; i < lines.length && lines[i].trim() !== '' && !/^(#|```|\||- )/.test(lines[i]); i++) para.push(lines[i]);
      html.push(`<p>${inline(para.join(' '))}</p>`);
    }
  }
  return { toc, body: html.join('\n') };
}

const drop = '<img src="logo.svg" alt="" height="24">';

function layout(current, title, toc, body) {
  const nav = pages
    .map((p) => `<a href="${p.slug}.html"${p.slug === current ? ' class="active"' : ''}>${p.title}</a>`)
    .concat(`<a href="try.html"${current === 'try' ? ' class="active"' : ''}>Try it</a>`)
    .join('\n');
  const contents = toc.length
    ? `<div class="toc"><p>On this page</p>${toc.map((t) => `<a href="#${t.id}">${escape(t.text)}</a>`).join('')}</div>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · Bloody MCP</title>
<link rel="preload" href="fonts/plex-mono-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="logo.svg" type="image/svg+xml">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header><a class="brand" href="index.html">${drop}Bloody<small>MCP</small></a><span class="spec">spec <b>2026-07-28</b></span><a class="gh" href="https://github.com/dbettin/bloody-mcp">github</a></header>
<div class="page">
<nav>${nav}${contents}</nav>
<main><h1>${escape(title)}</h1>
${body}
</main>
</div>
<footer><p class="site-note">Bloody MCP is Dave Bettin's project. It is not affiliated with, endorsed by or maintained by the Blood language project or Anomaly. For the official site, see <a href="https://blood-lang.org">blood-lang.org</a> and <a href="https://github.com/anomalyco/blood">github.com/anomalyco/blood</a>.</p><p>Model Context Protocol® and MCP™ and the MCP logo are trademarks of LF Projects, LLC. Bloody MCP is not affiliated with or endorsed by LF Projects.</p><p>Fonts: Anton and IBM Plex Mono, SIL Open Font License.</p></footer>
<script src="highlight.js"></script>
</body>
</html>
`;
}

// The README's own intro is HTML, which render() skips.
const intro = '<p>Build <a href="https://modelcontextprotocol.io">Model Context Protocol</a> servers and clients in <a href="https://github.com/anomalyco/blood">Blood</a>.</p>\n';

mkdirSync(out, { recursive: true });
for (const p of pages) {
  const md = readFileSync(join(root, p.file), 'utf8');
  const { toc, body } = render(md);
  const full = p.slug === 'benchmarks' ? body.replace('<table>', `${bars(md)}\n<table>`) : p.slug === 'index' ? intro + body : body;
  writeFileSync(join(out, `${p.slug}.html`), layout(p.slug, p.slug === 'index' ? 'A Bloody MCP SDK' : p.title, toc, full));
}
const tryBody = readFileSync(join(here, 'try.html'), 'utf8');
writeFileSync(join(out, 'try.html'), layout('try', 'Try it', [], tryBody));
for (const f of ['style.css', 'highlight.js', 'try.js']) copyFileSync(join(here, f), join(out, f));
copyFileSync(join(root, 'docs/assets/logo.svg'), join(out, 'logo.svg'));
mkdirSync(join(out, 'fonts'), { recursive: true });
for (const f of readdirSync(join(here, 'fonts'))) copyFileSync(join(here, 'fonts', f), join(out, 'fonts', f));
console.log(`built ${pages.length + 1} pages into ${out}`);
