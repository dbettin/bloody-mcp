# bloody_mcp.stdio

MCP over stdin and stdout, one message per line. `bloody_mcp.stdio.serve` runs a server that a client starts; `bloody_mcp.stdio.with_client` starts a server as a child process, hands you a client for it, and shuts it down afterwards.

```rust
let info = bloody_mcp.Implementation { name: "my-client", version: "1.0.0" }
provide { bloody_mcp.ClientHandler.Refuse } {
    let tools = bloody_mcp.stdio.with_client(std.sys.command("/path/to/server"), info) { c => c.list_tools()? }?
}
```

A server's stdout carries only messages, so log to stderr.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md). Guides: [Servers](https://github.com/dbettin/bloody-mcp/blob/main/docs/servers.md), [Clients](https://github.com/dbettin/bloody-mcp/blob/main/docs/clients.md).
