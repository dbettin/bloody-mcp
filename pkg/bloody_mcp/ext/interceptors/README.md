# bloody_mcp.ext.interceptors

Interceptors for servers and clients: an interceptor server offers validators, mutators and sinks, and the side sending or receiving a message runs them in a chain. Unofficial: it follows a draft that may change.

```rust
provide { std.tasks.PoolTasks, Notes, Guards, bloody_mcp.ext.interceptors.Enforce } { bloody_mcp.stdio.serve()? }
```

`Guards` is your `Interceptors` layer, which lists the interceptors and runs them. `Enforce` applies them to your own server, and `Server` offers them to other programs. To use another server's interceptors, call `discover`, build a `Chain` and `run` it for each message.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#extensions). Guide: [Interceptors](https://github.com/dbettin/bloody-mcp/blob/main/docs/extensions.md#interceptors).
