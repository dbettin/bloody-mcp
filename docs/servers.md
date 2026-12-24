# Servers

A server is a layer that implements the `mcp.Handler` service. Each method answers one MCP request. Lists you don't override are empty, calls and reads fail as unknown, and a feature's methods are only reachable when `info()` lists it in `capabilities`.

```rust
priv layer Notes: mcp.Handler {
    fn info() -> mcp.ServerInfo {
        mcp.ServerInfo {
            implementation: mcp.Implementation { name: "notes", version: "1.0.0" },
            capabilities: mcp.ServerCapabilities {}.with_tools().with_resources().with_prompts(),
            instructions: .Some("Stores short notes."),
        }
    }
}
```

Run it with `provide { std.tasks.PoolTasks, Notes } { mcp.stdio.serve()? }`, or `mcp.http.serve(port)` for HTTP. Both run requests at once on `std.tasks`, so answers can come back in a different order than the requests. A layer can declare `needs`, such as `std.sys.Fs` or your own database service, and tests can swap those out with `provide`.

There is no `initialize` handshake. Every request names its protocol version and the client's capabilities in `_meta`, and a request without them is refused. To try a stdio server by hand, send it one line:

```sh
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}' | ./notes
```

`io.modelcontextprotocol/clientInfo` is optional. A request that wants progress adds a `progressToken` to the same `_meta`.

To tell clients when your lists or resources change, end the capabilities with `.with_change_notifications()`. Without it, listening clients aren't sent the changes below.

## Tools

List tools in `list_tools` and run them in `call_tool`. Describe a tool's arguments with a struct that derives `mcp.Args`: `mcp.Tool.of<T>` takes the input schema from it, and `params.input<T>()` decodes and checks the arguments.

```rust
@derive(std.Json, mcp.Args)
priv struct AddArgs { a: i64, b: i64 }

fn list_tools(_cursor: Option<str>, mut _ctx: mcp.Context) -> mcp.ListToolsResult fails { jsonrpc.RpcError } {
    mcp.ListToolsResult { tools: [mcp.Tool.of<AddArgs>("add", "Adds two integers")] }
}

fn call_tool(params: mcp.CallToolParams, mut ctx: mcp.Context) -> mcp.CallToolResult fails { jsonrpc.RpcError } {
    match params.name {
        "add" => {
            let args: AddArgs = params.input<AddArgs>()?
            mcp.CallToolResult.text("${args.a + args.b}")
        },
        _ => fail mcp.unknown_tool(params.name),
    }
}
```

Results:

- `mcp.CallToolResult.text(s)`: one text block.
- `mcp.CallToolResult.json(value)`: `structuredContent`, plus the same JSON as text.
- `mcp.CallToolResult.error(s)`: a failed tool call (`isError: true`). Use this when the tool ran and failed, so the model can see why. Fail with an `RpcError` only for an unknown tool.

### Tool arguments

`@derive(std.Json, mcp.Args)` writes the JSON Schema of a struct. Each field is a property under its own name, so don't rename fields with `@std.Json`. A field is required unless it is an `Option` or has a default.

| Field type | Schema |
|---|---|
| `str` | `"type":"string"` |
| `bool` | `"type":"boolean"` |
| `u8` to `u64` | `"type":"integer","minimum":0` |
| `i8` to `i64` | `"type":"integer"` |
| `f32`, `f64` | `"type":"number"` |
| `Vec<T>` | `"type":"array"` with `T`'s schema as `items` |
| `Option<T>` | `T`'s schema, not required |
| a struct deriving `mcp.Args` | its object schema |
| a fieldless enum | `"type":"string"` with the variant names as `enum` |
| `std.json.Value` | `{}`, any value |

A field's doc comment becomes its `description` and a literal default its `default`. `@mcp.Args(..)` sets more:

- `description: "..."`: the `description`, in place of the doc comment.
- `minimum: 1`, `maximum: 50`: inclusive integer bounds on a number.
- `header: "Region"`: `x-mcp-header`, which mirrors a string, integer or boolean argument into the `Mcp-Param-Region` header over HTTP.

```rust
@derive(std.Json, mcp.Args)
priv struct SearchArgs {
    /// What to search for.
    query: str
    @mcp.Args(minimum: 1, maximum: 100)
    limit: u64 = 10
    @mcp.Args(header: "Region")
    zone: Option<str> = .None
}
```

`params.input<T>()` decodes the arguments and checks their bounds. When they don't fit, the call is answered with a tool error that names the field, such as ``Invalid arguments for tool `search`: `limit` must be at most 100``, so the model can fix the call and try again. A wrong enum value is answered with the allowed ones, and an integer may arrive as `1.0`. Reject arguments your own checks find wrong the same way with `fail mcp.invalid_arguments(params.name, "...")`. `params.args<T>()` decodes without checking and fails with Invalid params instead.

For a tool that returns `structuredContent`, declare its schema with `returning` and answer with `mcp.CallToolResult.json`:

```rust
mcp.Tool.of<AddArgs>("add", "Adds two integers").returning<Sum>()
```

`mcp.Args.schema<T>()` gives the schema as JSON text. `input_schema` and `output_schema` are JSON text and are sent as written, so you can also write them by hand with `mcp.Tool.new(name, description, schema)` and use any JSON Schema 2020-12 keyword.

## Resources

```rust
fn list_resources(_cursor: Option<str>, mut _ctx: mcp.Context) -> mcp.ListResourcesResult fails { jsonrpc.RpcError } {
    mcp.ListResourcesResult { resources: [mcp.Resource { uri: "notes://today", name: "today" }] }
}

fn read_resource(params: mcp.ReadResourceParams, mut ctx: mcp.Context) -> mcp.ReadResourceResult fails { jsonrpc.RpcError } {
    if params.uri != "notes://today" { fail mcp.resource_not_found(params.uri) }
    mcp.ReadResourceResult { contents: [mcp.ResourceContents.text(params.uri.clone(), "Buy milk")] }
}
```

Templates go in `list_resource_templates` as `mcp.ResourceTemplate { uri_template, name }`; `read_resource` receives the expanded URI.

## Prompts

```rust
fn list_prompts(_cursor: Option<str>, mut _ctx: mcp.Context) -> mcp.ListPromptsResult fails { jsonrpc.RpcError } {
    mcp.ListPromptsResult {
        prompts: [mcp.Prompt { name: "summarize", arguments: [mcp.PromptArgument { name: "topic", required: .Some(true) }] }],
    }
}

fn get_prompt(params: mcp.GetPromptParams, mut ctx: mcp.Context) -> mcp.GetPromptResult fails { jsonrpc.RpcError } {
    if params.name != "summarize" { fail mcp.unknown_prompt(params.name) }
    let topic: str = params.arguments.get_cloned("topic") ?? "everything"
    mcp.GetPromptResult { messages: [mcp.PromptMessage.user("Summarize my notes about $topic")] }
}
```

## Completions

Set `capabilities.completions` to `"{}"` and override `complete` to suggest values for a prompt or resource-template argument.

```rust
fn complete(params: mcp.CompleteParams, mut _ctx: mcp.Context) -> mcp.CompleteResult fails { jsonrpc.RpcError } {
    let values: Vec<str> = []
    for t in ["groceries", "work", "travel"] {
        if t.starts_with(params.argument.value) { values.push(t.clone()) }
    }
    mcp.CompleteResult { completion: mcp.Completion { values } }
}
```

## The request context

Every method but `info` and `watch` receives an `mcp.Context` for the request. A list may depend on who asks, such as on the token's scopes, but not on earlier requests.

| Method | What it does |
|---|---|
| `ctx.progress(done, total, message)` | Sends `notifications/progress` if the client asked for progress, right away. |
| `ctx.cancelled()` | Whether the client cancelled the request. No result is sent for a cancelled request. |
| `ctx.log(level, logger, data)` | Sends `notifications/message` if the client asked for logs at that level and the server sets `capabilities.logging` to `"{}"`. Logging is deprecated in 2026-07-28. |
| `ctx.tools_changed()`, `ctx.prompts_changed()`, `ctx.resources_changed()`, `ctx.resource_updated(uri)` | Notifies clients listening on `subscriptions/listen`, if the capabilities promise it (`with_change_notifications()`). |
| `ctx.client_has(capability)`, `ctx.require(capability)` | Checks the client's declared capabilities; `require` fails with `-32021`. |
| `ctx.auth_info()` | The verified bearer token, on an HTTP endpoint with authorization. |

A long tool should check `ctx.cancelled()` between steps and return early:

```rust
for i in 1..steps + 1 {
    if ctx.cancelled() { return mcp.CallToolResult.error("cancelled") }
    ctx.progress(i.to_f64(), .Some(steps.to_f64()), .None)
    work_on(i)
}
```

Over stdio the client cancels with `notifications/cancelled`. Over HTTP it closes the connection: a request that reports progress is answered with an SSE stream that carries the progress as it happens, then the result. A request that finishes without reporting progress is answered with plain JSON.

Code that makes its own `mcp.Context`, such as a test calling `mcp.handle_with`, closes it with `ctx.close()` when done.

## Changes outside a request

Override `watch` to announce changes that don't come from a request, such as a file the server serves changing on disk. The layer declares `needs { std.tasks.Tasks }` for `w.sleep`. The server runs `watch` alongside itself and waits for it when it stops, so return once `w.stopping()` is true. `w.sleep(duration)` waits and returns `false` when the server is stopping:

```rust
fn watch(w: mcp.Watch) {
    while w.sleep(std.time.seconds(1)) {
        if notes_changed_on_disk() { w.announce(.ResourcesListChanged) }
    }
}
```

`w.announce` takes the same changes as the request context: `.ToolsListChanged`, `.PromptsListChanged`, `.ResourcesListChanged` and `.ResourceUpdated(uri)`. Over HTTP they reach listen streams on every server thread within 20 ms. The demo server's `demo://clock` resource changes this way once a second.

## Asking the client for input

In 2026-07-28 a server can't send requests to the client. Instead it returns an `input_required` result listing what it needs, and the client calls again with the answers. The SDK handles the wire format; a handler checks for an answer and asks if there is none.

```rust
"delete_all" => {
    if ctx.input_as<Confirm>("confirm") is .Some(c) && c.action == "accept" {
        return mcp.CallToolResult.text("Deleted.")
    }
    let schema: str = r#"{"type":"object","properties":{"sure":{"type":"boolean"}}}"#
    if !ctx.ask("confirm", mcp.InputRequest.elicit("Delete every note?", schema)) {
        return mcp.CallToolResult.error("This client can't confirm deletions.")
    }
    mcp.CallToolResult {}
},
```

`ctx.ask` returns `false` without asking when the client didn't declare the capability the request needs, or the elicitation mode. When the handler asked, its return value is replaced by the `input_required` result.

- `mcp.InputRequest.elicit(message, schema)` asks the user (`elicitation`).
- `mcp.InputRequest.elicit_url(message, url)` asks the user to open a page, for input the client shouldn't see (`elicitation.url`).
- `mcp.InputRequest.sample(prompt, max_tokens)` asks the client's model (`sampling`).
- `mcp.InputRequest.list_roots()` asks for the client's roots (`roots`).

Between rounds the server keeps no memory. Use `ctx.keep_state(s)` to send state the client echoes back, and read it with `ctx.state()`. The client can change it, so sign anything you rely on with an `mcp.StateKey`. The second argument binds the state to one request, such as the tool and the user, so it can't be replayed on another; sealed state also expires after `mcp.STATE_TTL` (10 minutes).

```rust
let key: mcp.StateKey = mcp.StateKey.random()?
let binding: str = "${params.name}:$user"
ctx.keep_state(key.seal("step-2", binding))
// next round: fails with Invalid params if the state was altered, expired or issued for another binding
let step: str = key.open(ctx.state() ?? "", binding)?
```

`mcp.StateKey.new(secret)` takes a secret of at least 32 bytes, for servers that share one key.
