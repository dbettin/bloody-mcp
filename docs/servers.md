# Servers

A server is a layer that implements the `bloody_mcp.Handler` service. Each method handles one MCP request.

Lists you don't override are empty, and calls and reads fail as unknown. A feature's methods are only reachable when `info()` offers it with one of the `with_*` functions.

```rust
priv layer Notes: bloody_mcp.Handler {
    fn info() -> bloody_mcp.ServerInfo {
        bloody_mcp.ServerInfo.new("notes", "1.0.0")
            .with_tools()
            .with_resources()
            .with_prompts()
            .with_instructions("Stores short notes.")
    }
}
```

Run it with `provide { std.tasks.PoolTasks, Notes } { bloody_mcp.stdio.serve()? }`, or `bloody_mcp.http.serve(port)` for HTTP. Both run requests at once on `std.tasks`, so responses can come back in a different order than the requests.

A layer can declare `needs`, such as `std.sys.Fs` or your own database service. Tests can swap those out with `provide`.

There is no `initialize` handshake. Every request names its protocol version and the client's capabilities in `_meta`, and a request without them is refused. To try a stdio server by hand, send it one line:

```sh
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}' | ./notes
```

`io.modelcontextprotocol/clientInfo` is optional. A request that wants progress adds a `progressToken` to the same `_meta`.

To tell clients when your lists or resources change, add `.with_change_notifications()` after them in `info()`. Without it, listening clients aren't sent the changes below.

## Tools

List tools in `list_tools` and run them in `call_tool`. Describe a tool's arguments with a struct that derives `bloody_mcp.Args`: `bloody_mcp.Tool.from_args<T>` takes the input schema from it, and `call.input<T>()` decodes and checks the arguments.

```rust
@derive(std.Json, bloody_mcp.Args)
priv struct AddArgs { a: i64, b: i64 }

fn list_tools(_cursor: Option<str>, mut _ctx: bloody_mcp.Context) -> bloody_mcp.Tool.Page fails { jsonrpc.RpcError } {
    bloody_mcp.Tool.Page { tools: [bloody_mcp.Tool.from_args<AddArgs>("add", "Adds two integers")] }
}

fn call_tool(call: bloody_mcp.Tool.Call, mut ctx: bloody_mcp.Context) -> bloody_mcp.Tool.Result fails { jsonrpc.RpcError } {
    match call.name {
        "add" => {
            let args = call.input<AddArgs>()?
            bloody_mcp.Tool.Result.text("${args.a + args.b}")
        },
        _ => fail bloody_mcp.unknown_tool(call.name),
    }
}
```

Results:

- `bloody_mcp.Tool.Result.text(s)`: one text block.
- `bloody_mcp.Tool.Result.json(value)`: `structuredContent`, plus the same JSON as text.
- `bloody_mcp.Tool.Result.error(s)`: a failed tool call (`isError: true`). Use this when the tool ran and failed, so the model can see why. Fail with an `RpcError` only for an unknown tool.

### Tool arguments

`@derive(std.Json, bloody_mcp.Args)` writes the JSON Schema of a struct. Each field is a property under its own name, so don't rename fields with `@std.Json`. A field is required unless it is an `Option` or has a default.

| Field type | Schema |
|---|---|
| `str` | `"type":"string"` |
| `bool` | `"type":"boolean"` |
| `u8` to `u64` | `"type":"integer","minimum":0` |
| `i8` to `i64` | `"type":"integer"` |
| `f32`, `f64` | `"type":"number"` |
| `Vec<T>` | `"type":"array"` with `T`'s schema as `items` |
| `Option<T>` | `T`'s schema, not required |
| a struct deriving `bloody_mcp.Args` | its object schema |
| a fieldless enum | `"type":"string"` with the variant names as `enum` |
| `std.json.Value` | `{}`, any value |

A field's doc comment becomes its `description` and a literal default its `default`. `@bloody_mcp.Args(..)` sets more:

- `description: "..."`: the `description`, in place of the doc comment.
- `minimum: 1`, `maximum: 50`: inclusive integer bounds on a number.
- `header: "Region"`: `x-mcp-header`, which mirrors a string, integer or boolean argument into the `Mcp-Param-Region` header over HTTP.

```rust
@derive(std.Json, bloody_mcp.Args)
priv struct SearchArgs {
    /// What to search for.
    query: str
    @bloody_mcp.Args(minimum: 1, maximum: 100)
    limit: u64 = 10
    @bloody_mcp.Args(header: "Region")
    zone: Option<str> = .None
}
```

`call.input<T>()` decodes the arguments and checks their bounds. When they don't fit, the call returns a tool error that names the field, such as ``Invalid arguments for tool `search`: `limit` must be at most 100``. The model can then fix the call and try again.

- A wrong enum value gets an error that lists the allowed ones.
- An integer may arrive as `1.0`.

Reject arguments your own checks find wrong the same way with `fail bloody_mcp.invalid_arguments(call.name, "...")`.

For a tool that returns `structuredContent`, declare its schema with `returning` and answer with `bloody_mcp.Tool.Result.json`:

```rust
bloody_mcp.Tool.from_args<AddArgs>("add", "Adds two integers").returning<Sum>()
```

`bloody_mcp.Args.schema<T>()` gives the schema as JSON text. `input_schema` and `output_schema` are JSON text and are sent as written, so you can also write them by hand with `bloody_mcp.Tool.new(name, description, schema)` and use any JSON Schema 2020-12 keyword.

## Resources

```rust
fn list_resources(_cursor: Option<str>, mut _ctx: bloody_mcp.Context) -> bloody_mcp.Resource.Page fails { jsonrpc.RpcError } {
    bloody_mcp.Resource.Page { resources: [bloody_mcp.Resource { uri: "notes://today", name: "today" }] }
}

fn read_resource(params: bloody_mcp.Resource.Read, mut ctx: bloody_mcp.Context) -> bloody_mcp.Resource.Result fails { jsonrpc.RpcError } {
    if params.uri != "notes://today" { fail bloody_mcp.resource_not_found(params.uri) }
    bloody_mcp.Resource.Result { contents: [bloody_mcp.Resource.Contents.text(params.uri.clone(), "Buy milk")] }
}
```

Templates go in `list_resource_templates` as `bloody_mcp.Resource.Template { uri_template, name }`; `read_resource` receives the expanded URI.

## Prompts

```rust
fn list_prompts(_cursor: Option<str>, mut _ctx: bloody_mcp.Context) -> bloody_mcp.Prompt.Page fails { jsonrpc.RpcError } {
    bloody_mcp.Prompt.Page {
        prompts: [bloody_mcp.Prompt { name: "summarize", arguments: [bloody_mcp.Prompt.Argument { name: "topic", required: .Some(true) }] }],
    }
}

fn get_prompt(params: bloody_mcp.Prompt.Get, mut ctx: bloody_mcp.Context) -> bloody_mcp.Prompt.Result fails { jsonrpc.RpcError } {
    if params.name != "summarize" { fail bloody_mcp.unknown_prompt(params.name) }
    let topic: str = params.arguments.get_cloned("topic") ?? "everything"
    bloody_mcp.Prompt.Result { messages: [bloody_mcp.Prompt.Message.user("Summarize my notes about $topic")] }
}
```

## Completions

Add `.with_completions()` in `info()` and override `complete` to suggest values for a prompt or resource-template argument.

```rust
fn complete(params: bloody_mcp.Completion.Request, mut _ctx: bloody_mcp.Context) -> bloody_mcp.Completion.Result fails { jsonrpc.RpcError } {
    let values: Vec<str> = []
    for t in ["groceries", "work", "travel"] {
        if t.starts_with(params.argument.value) { values.push(t.clone()) }
    }
    bloody_mcp.Completion.Result { completion: bloody_mcp.Completion { values } }
}
```

## The request context

Every method but `info` and `watch` receives an `bloody_mcp.Context` for the request. A list may depend on who asks, such as on the token's scopes, but not on earlier requests.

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
    if ctx.cancelled() { return bloody_mcp.Tool.Result.error("cancelled") }
    ctx.progress(i.to_f64(), .Some(steps.to_f64()), .None)
    work_on(i)
}
```

Over stdio the client cancels with `notifications/cancelled`. Over HTTP it closes the connection.

Over HTTP, a request that reports progress gets an SSE stream that carries the progress as it happens, then the result. A request that finishes without reporting progress gets plain JSON.

Code that makes its own `bloody_mcp.Context`, such as a test calling `bloody_mcp.handle_with`, closes it with `ctx.close()` when done.

## Changes outside a request

Override `watch` to announce changes that don't come from a request, such as a file the server serves changing on disk. The layer declares `needs { std.tasks.Tasks }` for `w.sleep`.

The server runs `watch` alongside itself and waits for it when it stops. Return once `w.stopping()` is true. `w.sleep(duration)` waits and returns `false` when the server is stopping:

```rust
fn watch(w: bloody_mcp.Watch) {
    while w.sleep(std.time.seconds(1)) {
        if notes_changed_on_disk() { w.announce(.ResourcesListChanged) }
    }
}
```

`w.announce` takes the same changes as the request context: `.ToolsListChanged`, `.PromptsListChanged`, `.ResourcesListChanged` and `.ResourceUpdated(uri)`. Over HTTP they reach listen streams on every server thread within 20 ms. The demo server's `demo://clock` resource changes this way once a second.

## Who may listen

By default a client hears every change it asks for that the capabilities offer. Override `listen` when that depends on the caller. It gets the notifications the client may have and returns the ones this caller is allowed; failing refuses the subscription:

```rust
fn listen(asked: bloody_mcp.Subscription.Filter, mut ctx: bloody_mcp.Context) -> bloody_mcp.Subscription.Filter fails { jsonrpc.RpcError } {
    ctx.require_scopes(["notes:read"])?
    let mine: Vec<str> = []
    for uri in asked.resource_subscriptions {
        if may_read(ctx, uri) { mine.push(uri.clone()) }
    }
    bloody_mcp.Subscription.Filter { resource_subscriptions: mine, ..asked }
}
```

The client is told which notifications it will get. Check resources here whenever `read_resource` checks them, or a caller can learn when a resource it can't read changes.

## Asking the client for input

In 2026-07-28 a server can't send requests to the client. Instead it returns an `input_required` result listing what it needs. The client calls again with the answers.

The SDK handles the wire format. A handler checks for an answer and requests input if there is none.

```rust
"delete_all" => {
    if ctx.input_as<Confirm>("confirm") is .Some(c) && c.action == "accept" {
        return bloody_mcp.Tool.Result.text("Deleted.")
    }
    let schema: str = r#"{"type":"object","properties":{"sure":{"type":"boolean"}}}"#
    if !ctx.ask("confirm", bloody_mcp.InputRequest.elicit("Delete every note?", schema)) {
        return bloody_mcp.Tool.Result.error("This client can't confirm deletions.")
    }
    bloody_mcp.Tool.Result {}
},
```

`ctx.ask` returns `false` without asking when the client didn't declare the capability the request needs, or the elicitation mode. When the handler asked, its return value is replaced by the `input_required` result.

- `bloody_mcp.InputRequest.elicit(message, schema)` asks the user (`elicitation`).
- `bloody_mcp.InputRequest.elicit_url(message, url)` asks the user to open a page, for input the client shouldn't see (`elicitation.url`).
- `bloody_mcp.InputRequest.sample(prompt, max_tokens)` asks the client's model (`sampling`).
- `bloody_mcp.InputRequest.list_roots()` asks for the client's roots (`roots`).

Between rounds the server keeps no memory. Use `ctx.keep_state(s)` to send state the client echoes back, and read it with `ctx.state()`.

The client can change the state, so sign anything you rely on with an `bloody_mcp.StateKey`:

- The second argument binds the state to one request, such as the tool and the user. It can't be replayed on another.
- Sealed state expires after `bloody_mcp.STATE_TTL` (10 minutes).

```rust
let key = bloody_mcp.StateKey.random()?
let binding: str = "${call.name}:$user"
ctx.keep_state(key.seal("step-2", binding))
// next round: fails with Invalid params if the state was altered, expired or issued for another binding
let step: str = key.open(ctx.state() ?? "", binding)?
```

`bloody_mcp.StateKey.from_secret(secret)` takes a secret of at least 32 bytes, for servers that share one key.

## Wrapping a server

A layer that needs `bloody_mcp.Handler` and also provides it sits on top of another server. Use one for work that applies to every tool, such as access checks, logging or redaction. End the layer with `..` to pass the methods you don't override to the server below.

`on_request` runs before each request is answered. Return new `params` to replace the ones sent, `.None` to keep them, or fail to refuse the request. This layer lets only callers whose token has the `notes:write` scope run tools:

```rust
priv layer WritersOnly: bloody_mcp.Handler needs { bloody_mcp.Handler } {
    fn on_request(method: str, params: str, mut ctx: bloody_mcp.Context) -> Option<str> fails { jsonrpc.RpcError } {
        if method == "tools/call" { ctx.require_scopes(["notes:write"])? }
        bloody_mcp.Handler.on_request(method, params, mut ctx)?
    }
    ..
}
```

`on_result` runs on each successful result before it is sent, and can replace it. This one hides an API key wherever a tool, resource or prompt returns it:

```rust
priv layer HideKey(move key: str): bloody_mcp.Handler needs { bloody_mcp.Handler } {
    fn on_result(method: str, result: str, mut ctx: bloody_mcp.Context) -> Option<str> fails { jsonrpc.RpcError } {
        let below = bloody_mcp.Handler.on_result(method, result, mut ctx)? ?? result.clone()
        .Some(below.replace(key, "[hidden]"))
    }
    ..
}
```

List the layers after the server in `provide`. The last one sees a request first and its result last:

```rust
provide { std.tasks.PoolTasks, Notes, HideKey(api_key), WritersOnly } { bloody_mcp.stdio.serve()? }
```

Both methods work on JSON text, because they see every method, including extensions and the 2027-03-30 preview. To change one operation and keep its types, override that operation instead. This layer logs the tools that fail:

```rust
priv layer LogFailures: bloody_mcp.Handler needs { bloody_mcp.Handler, std.Log } {
    fn call_tool(call: bloody_mcp.Tool.Call, mut ctx: bloody_mcp.Context) -> bloody_mcp.Tool.Result fails { jsonrpc.RpcError } {
        let result = bloody_mcp.Handler.call_tool(call, mut ctx)?
        if result.is_error == .Some(true) { std.Log.warn("tool ${call.name} failed") }
        result
    }
    ..
}
```

Put access checks in `on_request`, not in `call_tool`. A request at the preview revision runs its tool without going through `Handler.call_tool`.

These don't pass through `on_request` and `on_result`:

- `subscriptions/listen`, which goes to `listen`
- progress and log messages, which go straight to the client

To offer these checks to other programs over MCP, see [Interceptors](extensions.md#interceptors).
