# bloody.http

The Streamable HTTP transport for servers and clients, with OAuth 2.1 on both sides.

```rust
provide { std.tasks.PoolTasks, Notes } { bloody.http.serve(8000)? }
```

That serves the handler `Notes` at `http://127.0.0.1:8000/mcp`. `Options.threads` sets how many cores it uses, `serve_authorized` requires access tokens, and `bloody.http.Endpoint` mounts MCP in a server you already have. `bloody.http.Client` connects to a URL and signs in with `bloody.http.OAuth` when the server asks.

HTTPS and token signatures use Blood's own cryptography, which is pre-alpha and unaudited. See [SECURITY.md](https://github.com/dbettin/bloody-mcp/blob/main/SECURITY.md).

Install it with the commands in [Installation](https://mcp.blooddocs.dev/installation.html#http). Do the [core step](https://mcp.blooddocs.dev/installation.html#core-and-stdio) first.

Guides:

- [HTTP and authorization](https://mcp.blooddocs.dev/http.html)
- [Clients](https://mcp.blooddocs.dev/clients.html#over-http)
