# bloody_mcp.http

The Streamable HTTP transport for servers and clients, with OAuth 2.1 on both sides.

```rust
provide { std.tasks.PoolTasks, Notes } { bloody_mcp.http.serve(8000)? }
```

That serves the handler `Notes` at `http://127.0.0.1:8000/mcp`. `Options.threads` sets how many cores it uses, `serve_authorized` requires access tokens, and `bloody_mcp.http.Endpoint` mounts MCP in a server you already have. `bloody_mcp.http.Client` connects to a URL and signs in with `bloody_mcp.http.OAuth` when the server asks.

HTTPS and token signatures use Blood's own cryptography, which is pre-alpha and unaudited. See [SECURITY.md](https://github.com/dbettin/bloody-mcp/blob/main/SECURITY.md).

Install it with the commands in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#http). Do the [core step](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#core-and-stdio) first. Guides: [HTTP and authorization](https://github.com/dbettin/bloody-mcp/blob/main/docs/http.md), [Clients](https://github.com/dbettin/bloody-mcp/blob/main/docs/clients.md#over-http).
