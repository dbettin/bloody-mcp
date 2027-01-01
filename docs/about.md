# About

<div class="about-me">
<div>
<p class="about-kicker">Made by</p>
<p class="about-name">Dave Bettin</p>
<p>Dave makes Bloody MCP and these docs with his little agents. He also writes MCP Bits, a weekly newsletter on MCP.</p>
<div class="about-links"><a class="on" href="https://x.com/dbettin">@dbettin on X</a><a href="https://github.com/dbettin">GitHub</a><a href="https://github.com/dbettin/bloody-mcp/issues">Report a bug</a></div>
</div>
</div>

Bloody MCP is Dave Bettin's own project. The Blood language project, Anomaly and the Model Context Protocol project didn't make it and don't endorse it.

## The spec

<div class="about-facts">
  <a href="https://modelcontextprotocol.io/specification/2026-07-28"><span>Implements</span><b>2026-07-28</b><small>and no older revision</small></a>
  <a href="https://voting.modelcontextprotocol.io/p/releases/2027-03-30"><span>Next revision</span><b>2027-03-30</b><small>two changes in bloody.preview</small></a>
  <a href="https://github.com/modelcontextprotocol/conformance"><span>Conformance suite</span><b>0.2.0</b><small>run by CI on every push</small></a>
</div>

In 2026-07-28 there's no `initialize` handshake. Each request carries its protocol version and the client's capabilities in `_meta`. A request at an older version gets error `-32022`, Unsupported protocol version.

`bloody.preview` has typed tool results (SEP-3676) and version tags (SEP-3681) from 2027-03-30. [Extensions](extensions.md) lists every other SEP the SDK supports outside the core spec.

<p class="about-chips"><a href="https://modelcontextprotocol.io/specification/2026-07-28/changelog">2026-07-28 changelog</a><a href="https://modelcontextprotocol.io/specification/draft/changelog">Draft changelog</a><a href="https://voting.modelcontextprotocol.io">SEP voting</a><a href="https://mcpspecyet.org">MCP spec yet?</a></p>

## The Blood sites

- [blooddocs.dev](https://blooddocs.dev) has the docs for the language and the standard library. Every example is tested against the current Blood release.
- [lab.blooddocs.dev](https://lab.blooddocs.dev) is the Lab, where you write and run Blood in the browser.
- [tour.blooddocs.dev](https://tour.blooddocs.dev) is the tour: 26 short lessons and 28 deep dives, each with a program you can run.
- [vials.blooddocs.dev](https://vials.blooddocs.dev) is Vials, the Blood package browser. It searches Blood packages and shows each one's API docs and source.
- [mcp.blooddocs.dev](https://mcp.blooddocs.dev) has the docs for Bloody MCP, an SDK for MCP servers and clients in Blood. Its `/mcp` is the docs MCP server.
- [vials.blooddocs.dev/docs](https://vials.blooddocs.dev/docs/) is Vials Docs, which builds API docs for any Blood project.

## Dave's other MCP projects

<div class="about-cards">
  <a class="mail" href="https://mcpbits.substack.com"><b>MCP Bits</b><span>A weekly newsletter on accepted SEPs, SDK releases and security fixes.</span><small>mcpbits.substack.com</small></a>
  <a class="board" href="https://mcpspecyet.org"><b>MCP spec yet?</b><span>Every MCP feature by stage, from open SEP to core spec, and the official SDKs that support it. Rechecked every Sunday and Wednesday.</span><small>mcpspecyet.org</small></a>
  <a class="server" href="https://blooddocs.dev/mcp.html"><b>Blood docs MCP server</b><span>Runs on this SDK. Agents search the Blood docs there and compile and run Blood programs.</span><small>mcp.blooddocs.dev/mcp</small></a>
  <a class="book" href="https://vials.blooddocs.dev/docs/"><b>Vials Docs</b><span>Builds these pages. <code>vials-docs mcp</code> serves any Blood project's API docs to an agent.</span><small>vials.blooddocs.dev/docs</small></a>
</div>
