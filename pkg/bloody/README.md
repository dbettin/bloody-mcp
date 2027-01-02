# bloody

The core of the SDK: the [Model Context Protocol](https://modelcontextprotocol.io/specification/2026-07-28) types, `bloody.Handler` for servers and `bloody.Client` for clients. It does no I/O of its own; pair it with [`bloody.stdio`](stdio) or [`bloody.http`](http).

```rust
priv layer Greeter: bloody.Handler {
    fn info() -> bloody.ServerInfo {
        bloody.ServerInfo.new("greeter", "1.0.0").with_tools()
    }

    fn call_tool(call: bloody.Tool.Call, mut _ctx: bloody.Context) -> bloody.Tool.Result fails { jsonrpc.RpcError } {
        if call.name != "greet" { fail bloody.unknown_tool(call.name) }
        bloody.Tool.Result.text("Hello!")
    }
}
```

`bloody.handle` answers one message in memory, so you can test a handler without a transport.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md).

Guides:

- [Servers](https://github.com/dbettin/bloody-mcp/blob/main/docs/servers.md)
- [Clients](https://github.com/dbettin/bloody-mcp/blob/main/docs/clients.md)
- [Testing](https://github.com/dbettin/bloody-mcp/blob/main/docs/testing.md)
