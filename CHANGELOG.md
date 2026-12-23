# Changelog

## Unreleased

- Breaking: `mcp.ext.task_fail` is now `mcp.ext.task_error`.
- `mcp.http.Options.workers` sets how many requests each server thread runs at once on worker tasks. `0` runs handlers on the server thread, which is faster for quick handlers.
- `mcp.CallToolResult.text_content()` returns a result's text.
- `mcp.Handler.watch` runs alongside the server and announces changes made outside a request, through `mcp.Watch`. The demo server's new `demo://clock` resource uses it.
- Breaking: `OAuth.client_credentials`, `client_credentials_jwt`, `jwt_bearer` and `enterprise` need `.with_issuer(issuer)`, and refuse to send credentials without it. Before, they sent them to whatever authorization server the MCP server named. `.with_any_issuer()` keeps the old behaviour for tests.
- Fixed: integer `Mcp-Param-*` values past 2^53 matched different body values.
- Over HTTP, every request runs on a worker task, so a slow handler no longer holds up the server thread. Any request that reports progress or log messages streams them while it runs, and closing the connection cancels it. Before, a `tools/call` that asked for SSE held the server thread until its first progress message.
- Fixed: a request that sends a checked header (`MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name` or a declared `Mcp-Param-*`) more than once is refused with `400`; only the first copy used to be checked.
- `mcp.http.Lane` and `mcp.http.run_requests` for mounting the endpoint in your own `http` server.
- Fixed: a `maxAgeMs` too large to convert to nanoseconds crashed an events server, and a heartbeat grant too large crashed an events client.
- Fixed: expired poll leases are unsubscribed even without the webhook worker, and late webhook verification results no longer pile up.
- Breaking: `TaskStore.create` returns `Option<str>`. `TaskStore.Memory` keeps at most 1,000 tasks per owner and refuses new ones past that.
- CI runs the events extension's draft conformance scenarios.
- Breaking: the SDK builds with Blood 0.0.20. Projects pinned to 0.0.19 move with `blood toolchain use 0.0.20` and `blood pkg update`.
- `mcp.audit_tools` and `mcp.http.audit_tools` list problems in a tool list, for use in tests.
- MCP Apps in `mcp.ext`: `AppView` serves an HTML view as a `ui://` resource, `with_view` and `for_view_only` point tools at it, and `shows_apps(ctx)` says whether the client can show it.
- `mcp.Tool`, `mcp.Resource` and `mcp.ResourceContents` have a `meta` field for `_meta`.
- Progress is sent while a tool runs, over stdio and over HTTP, and clients can cancel requests: `notifications/cancelled` over stdio, closing the response stream over HTTP. Tools check `ctx.cancelled()`.
- `serve_stdio` runs up to 16 requests at once, so answers can come back out of order.
- Breaking: `mcp.serve_stdio`, `mcp.http.serve` and `mcp.http.serve_authorized` need `std.tasks.Tasks`; provide `std.tasks.PoolTasks` at the program root.
- Breaking: `mcp.Context` is linear. Code that makes one with `mcp.Context.new()` closes it with `ctx.close()`. Handlers, which receive `mut ctx`, are unaffected.
- Tool schemas from Blood types: `@derive(std.Json, mcp.Args)`, `mcp.Tool.of<T>` and `params.input<T>()`. Bad arguments come back as a tool error naming the field.
- `mcp.http.Options.address` sets the address to listen on, such as `0.0.0.0` for a hosted server.
- Fixed: `mcp` needs the `.Clock` and `.Scheduler` capabilities. The install line and `mcp.http` and `mcp.ext` now grant them, so `blood check` passes in projects that add the SDK from Git.
- `ctx.require_scopes` for per-tool scopes; over HTTP a missing scope gets a `403` step-up challenge.
- `mcp.http.Tokens.Jwt` verifies JWT access tokens against an authorization server's JWK Set.
- `mcp.http.Options.allowed_hosts`: requests whose `Host` isn't loopback or listed are refused.
- `mcp.AuthInfo.subject`: tasks and event subscriptions stay with their owner across token refreshes.
- CI runs the extension scenarios and interop tests against the TypeScript SDK 2.6.0.

## 0.3.0

- Extensions in the new opt-in `mcp.ext` package: tasks, skills (server and client) and events (poll, push and webhooks).
- Authorization extensions in `mcp.http`: client credentials with a secret or a signed key, workload identity federation, enterprise-managed authorization and DPoP.
- `serve_parallel` serves on every core; change notifications reach listen streams on every thread.
- Security fixes: issuer-bound OAuth credentials, required PKCE S256, HTTPS authorization server endpoints, size limits on stdio lines, JSON bodies and OAuth responses, stricter `Mcp-Param-*` checks, and bound, expiring request state.
- Benchmarks against the TypeScript and Rust SDKs, and a docs site.
- Breaking: code that calls `mcp.http.serve` lists `mcp.http.Hooks` in its `needs`.

## 0.2.1

- A GitHub Actions workflow runs the tests and the conformance suite.
- Fixed two crashes on non-ASCII text in authorization headers.

## 0.2.0

- OAuth client: discovery, dynamic registration, client ID metadata documents, PKCE, scope step-up and token refresh. All 25 `auth/*` client scenarios pass.
- Bearer-token authorization for servers.

## 0.1.0

- Servers and clients for MCP 2026-07-28 over stdio and Streamable HTTP, with streaming, subscriptions and input requests.
- Passes the server and client conformance suites.
