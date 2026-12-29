# bloody_mcp.preview

The draft `2027-03-30` protocol revision for servers and clients: tools return one typed result with its schema (SEP-3676), and tools, prompts and resources carry version tags (SEP-3681). A server answers `2027-03-30` requests with these drafts and keeps answering `2026-07-28` ones as before. Unofficial: both drafts may change.

```rust
provide { Weather, WeatherTools, bloody_mcp.preview.Revision(bloody_mcp.preview.Options {}) } { bloody_mcp.stdio.serve()? }
```

Write tools once in a `Tools` layer that returns a `Tool.Result`. Clients call `with_protocol_version(bloody_mcp.preview.PROTOCOL_VERSION)` and then this package's `list_tools` and `call_tool`.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#extensions). Guide: [The 2027-03-30 revision](https://github.com/dbettin/bloody-mcp/blob/main/docs/extensions.md#the-2027-03-30-revision).
