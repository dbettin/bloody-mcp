# mcp.http

The Streamable HTTP transport for servers and clients, with OAuth 2.1 on both sides.

```rust
provide { std.tasks.PoolTasks, Notes } { mcp.http.serve(8000)? }
```

That serves the handler `Notes` at `http://127.0.0.1:8000/mcp`. `serve_parallel` uses every core, `serve_authorized` requires access tokens, and `mcp.http.Endpoint` mounts MCP in a server you already have. `mcp.http.Client` connects to a URL and signs in with `mcp.http.OAuth` when the server asks.

HTTPS and token signatures use Blood's own cryptography, which is pre-alpha and unaudited. See [SECURITY.md](https://github.com/dbettin/blood-mcp-sdk/blob/main/SECURITY.md).

Install it with the command in [Installation](https://github.com/dbettin/blood-mcp-sdk/blob/main/docs/installation.md#http). Guides: [HTTP and authorization](https://github.com/dbettin/blood-mcp-sdk/blob/main/docs/http.md), [Clients](https://github.com/dbettin/blood-mcp-sdk/blob/main/docs/clients.md#over-http).
