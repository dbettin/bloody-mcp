# mcp

The core of the SDK: the [Model Context Protocol](https://modelcontextprotocol.io/specification/2026-07-28) types, `mcp.Handler` for servers and `mcp.Client` for clients. It does no I/O of its own; pair it with [`mcp.stdio`](stdio) or [`mcp.http`](http).

```rust
priv layer Greeter: mcp.Handler {
    fn info() -> mcp.ServerInfo {
        mcp.ServerInfo {
            implementation: mcp.Implementation { name: "greeter", version: "1.0.0" },
            capabilities: mcp.ServerCapabilities {}.with_tools(),
        }
    }

    fn call_tool(params: mcp.CallToolParams, mut _ctx: mcp.Context) -> mcp.CallToolResult fails { jsonrpc.RpcError } {
        if params.name != "greet" { fail mcp.unknown_tool(params.name) }
        mcp.CallToolResult.text("Hello!")
    }
}
```

`mcp.handle` answers one message in memory, so you can test a handler without a transport.

Install it with the command in [Installation](https://github.com/dbettin/blood-mcp-sdk/blob/main/docs/installation.md). Guides: [Servers](https://github.com/dbettin/blood-mcp-sdk/blob/main/docs/servers.md), [Clients](https://github.com/dbettin/blood-mcp-sdk/blob/main/docs/clients.md), [Testing](https://github.com/dbettin/blood-mcp-sdk/blob/main/docs/testing.md).
