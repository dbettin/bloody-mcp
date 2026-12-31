# bloody.ext.tasks

The tasks extension for servers: a tool call returns at once, and the client polls for the result. Unofficial: it follows a draft that may change.

```rust
if bloody.ext.tasks.wanted(ctx) { return bloody.ext.tasks.start(mut ctx, "report", call.arguments)? }
```

`start` queues a job. Your `bloody.ext.tasks.Work` layer runs it on a worker and reports with `status`, `input`, `complete` and `error`. `Store.Memory` keeps tasks for as long as you tell it to; they don't survive a restart.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#extensions). Guide: [Tasks](https://github.com/dbettin/bloody-mcp/blob/main/docs/extensions.md#tasks).
