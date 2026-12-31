# bloody.ext.events

The events extension for servers and clients: a client follows things that happen on the server by polling, over a push stream or through a webhook. Unofficial: it follows a draft that may change.

```rust
bloody.ext.events.emit("alerts.raised", bloody.ext.events.Event { data: r#"{"severity":"high"}"# })
```

A server emits events, or reads them from upstream in an `bloody.ext.events.Source` layer. `Poller`, `Streamer` and `WebhookSubscription` follow them from a client. It runs over HTTP and needs `bloody.http`.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#extensions). Guide: [Events](https://github.com/dbettin/bloody-mcp/blob/main/docs/extensions.md#events).
