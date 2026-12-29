# bloody_mcp.ext.interceptors

Interceptors for servers and clients: an interceptor server offers validators, mutators and sinks, and the side sending or receiving a message runs them in a chain. Unofficial: it follows a draft that may change.

```rust
let report = bloody_mcp.ext.interceptors.run(mut c, chain, "tools/call", .Request, .Sending, payload)?
```

Implement the `Interceptors` service and provide the `Server` layer to offer interceptors. The `Report` from `run` says whether the message was blocked and gives the final payload.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#extensions). Guide: [Interceptors](https://github.com/dbettin/bloody-mcp/blob/main/docs/extensions.md#interceptors).
