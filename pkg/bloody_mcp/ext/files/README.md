# bloody_mcp.ext.files

File uploads and downloads for servers and clients: a tool marks file arguments, the client sends the files inline in the call, and a result can list files to download. Unofficial: it follows a draft that may change, and out-of-band uploads aren't implemented.

```rust
let files = bloody_mcp.ext.files.receive(params.arguments, input_schema, 1_000_000)
```

`receive` checks each file's size, type and digest. `offer_downloads` lists download targets in a result, and the client's `fetch` downloads one and checks it.

Install it with the command in [Installation](https://github.com/dbettin/bloody-mcp/blob/main/docs/installation.md#extensions). Guide: [Files](https://github.com/dbettin/bloody-mcp/blob/main/docs/extensions.md#files).
