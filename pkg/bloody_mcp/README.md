# bloody_mcp

The core of the SDK: the [Model Context Protocol](https://modelcontextprotocol.io/specification/2026-07-28) types, `bloody_mcp.Handler` for servers and `bloody_mcp.Client` for clients. It does no I/O of its own; pair it with [`bloody_mcp.stdio`](stdio) or [`bloody_mcp.http`](http).

```rust
priv layer Greeter: bloody_mcp.Handler {
    fn info() -> bloody_mcp.ServerInfo {
        bloody_mcp.ServerInfo {
            implementation: bloody_mcp.Implementation { name: "greeter", version: "1.0.0" },
            capabilities: bloody_mcp.ServerCapabilities {}.with_tools(),
        }
    }

    fn call_tool(params: bloody_mcp.CallToolParams, mut _ctx: bloody_mcp.Context) -> bloody_mcp.CallToolResult fails { jsonrpc.RpcError } {
        if params.name != "greet" { fail bloody_mcp.unknown_tool(params.name) }
        bloody_mcp.CallToolResult.text("Hello!")
    }
}
```

`bloody_mcp.handle` answers one message in memory, so you can test a handler without a transport.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md). Guides: [Servers](https://github.com/dbettin/bloody-mcp/blob/main/docs/servers.md), [Clients](https://github.com/dbettin/bloody-mcp/blob/main/docs/clients.md), [Testing](https://github.com/dbettin/bloody-mcp/blob/main/docs/testing.md).
