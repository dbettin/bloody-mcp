# bloody_mcp.ext.cards

Server Cards for servers and clients: a server publishes a card describing its endpoint at `<MCP URL>/server-card`, and a domain lists its cards in an AI Catalog at `/.well-known/ai-catalog.json`. Unofficial: it follows a draft that may change.

```rust
let card = bloody_mcp.ext.cards.ServerCard.from_info("weather", info, "https://weather.example/mcp")
```

The `Serve` layer answers both documents above `bloody_mcp.http`. On the client, `discover(origin)` reads a domain's catalog and its cards.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#extensions). Guide: [Server Cards](https://github.com/dbettin/bloody-mcp/blob/main/docs/extensions.md#server-cards).
