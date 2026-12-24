# bloody_mcp.ext.apps

MCP Apps for servers: a tool that also has an HTML view, which the client shows next to the result. Unofficial: it follows a draft that may change.

```rust
let view = bloody_mcp.ext.apps.View { uri: "ui://weather/dashboard", name: "Weather dashboard", html: "<h1>Sunny</h1>" }
let tool = bloody_mcp.ext.apps.with_view(bloody_mcp.Tool.new("forecast", "Gets the forecast", r#"{"type":"object"}"#), view.uri)
```

Serve `view.resource()` and `view.contents()` from your resource handlers. The page gets no network access unless the view lists the origins it needs.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#extensions). Guide: [Apps](https://github.com/dbettin/bloody-mcp/blob/main/docs/extensions.md#apps).
