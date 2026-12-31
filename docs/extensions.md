# Extensions

MCP extensions add features outside the core 2026-07-28 spec. This SDK supports the ones below. Each is opt-in: nothing changes until you turn it on. Support for them is unofficial and their APIs may change as the extensions do.

| Extension | Side | Where | Conformance |
|---|---|---|---|
| Tasks (`io.modelcontextprotocol/tasks`) | server | `bloody_mcp.ext.tasks` | all 10 scenarios |
| Skills (`io.modelcontextprotocol/skills`, SEP-2640) | server and client | `bloody_mcp.ext.skills` | all 3 server and 4 client scenarios |
| Events (`io.modelcontextprotocol/events`, SEP-3415) | server and client | `bloody_mcp.ext.events` | all 5 server and 4 client scenarios of the draft suite |
| Apps (`io.modelcontextprotocol/ui`, SEP-1865) | server | `bloody_mcp.ext.apps` | none in the suite; tested against the spec's examples |
| Client credentials (SEP-1046) | client | `bloody_mcp.http` | `auth/client-credentials-basic`, `auth/client-credentials-jwt` |
| Workload identity federation (SEP-1933) | client | `bloody_mcp.http` | `auth/wif-jwt-bearer` |
| Enterprise-managed authorization (SEP-990) | client | `bloody_mcp.http` | `auth/enterprise-managed-authorization` |
| DPoP (SEP-1932) | client | `bloody_mcp.http` | `auth/dpop`, `auth/dpop-nonce` |
| Server Cards (`io.modelcontextprotocol/server-card`, SEP-2127) | server and client | `bloody_mcp.ext.cards` | none in the suite |
| Files (`io.modelcontextprotocol/files`, SEP-3635), inline uploads only | server and client | `bloody_mcp.ext.files` | none in the suite |
| Interceptors (`io.modelcontextprotocol/interceptors`, SEP-2624) | server and client | `bloody_mcp.ext.interceptors` | none in the suite |
| The 2027-03-30 revision: typed tool results (SEP-3676) and version tags (SEP-3681) | server and client | `bloody_mcp.preview` | none in the suite |

Tasks, skills, events, apps, cards, files, interceptors and the 2027-03-30 revision are packages of their own; the rest are in `bloody_mcp.http`. A program that doesn't add one builds and behaves exactly as with `bloody_mcp` alone. Add the ones you use with the commands in [Installation](installation.md#extensions).

## Tasks

A task lets a tool call return at once and finish later. The client polls `tasks/get`, answers input requests with `tasks/update`, and can `tasks/cancel`.

Declare the extension, hand `tasks/*` requests to `bloody_mcp.ext.tasks.request`, and start a task from a tool:

```rust
fn info() -> bloody_mcp.ServerInfo {
    bloody_mcp.ServerInfo.new("reports", "1.0.0").with_tools().with_extension(bloody_mcp.ext.tasks.EXTENSION)
}

fn call_tool(call: bloody_mcp.Tool.Call, mut ctx: bloody_mcp.Context) -> bloody_mcp.Tool.Result fails { jsonrpc.RpcError } {
    if bloody_mcp.ext.tasks.wanted(ctx) { return bloody_mcp.ext.tasks.start(mut ctx, "report", call.arguments)? }
    // ... answer directly
}

fn extension_request(method: str, params: str, mut ctx: bloody_mcp.Context) -> Option<str> fails { jsonrpc.RpcError } {
    bloody_mcp.ext.tasks.request(method, params, ctx)?
}
```

Tasks run on workers. Write the work as an `bloody_mcp.ext.tasks.Work` layer, then start the workers next to the server:

```rust
priv layer ReportWork: bloody_mcp.ext.tasks.Work needs { bloody_mcp.ext.tasks.Store, std.sys.Clock } {
    fn run(job: bloody_mcp.ext.tasks.Job) {
        bloody_mcp.ext.tasks.status(job.task_id, "building the report")
        if bloody_mcp.ext.tasks.sleep(job.task_id, std.time.seconds(2)) {
            bloody_mcp.ext.tasks.complete(job.task_id, bloody_mcp.Tool.Result.text("done"))
        }
    }
}

provide { std.tasks.PoolTasks, bloody_mcp.ext.tasks.Store.Memory(.Some(std.time.seconds(600)), std.time.millis(100)), ReportWork, Reports } {
    scope {
        let workers = fork { bloody_mcp.ext.tasks.run_workers(4) }
        defer {
            bloody_mcp.ext.tasks.Store.close()
            workers.join_ok()
        }
        bloody_mcp.http.serve(8000)?
    }
}
```

`Store.Memory(ttl, poll_interval)` keeps tasks in memory for `ttl` after they're created. It keeps at most 1,000 per owner. Past that, a new task replaces the owner's oldest finished one.

A task belongs to the principal that created it. Other principals get `Task not found`.

Inside the work:

- `sleep` returns `false` once the task is cancelled, so work stops early.
- `input` requests input from the client and waits for `tasks/update`.

## Skills

Skills are folders with a `SKILL.md` and supporting files that a server offers to the client's model. `bloody_mcp.ext.skills.Catalog` builds the catalog from files, checks names and frontmatter, and computes each file's SHA-256 digest:

```rust
let skills = bloody_mcp.ext.skills.Catalog.new([
    bloody_mcp.ext.skills.File.text("refunds/SKILL.md", "---\nname: refunds\ndescription: Process customer refunds.\n---\n# Refunds\n"),
    bloody_mcp.ext.skills.File.text("refunds/templates/email.md", "Your refund is on its way.\n"),
])?
```

To serve the catalog:

1. Offer it with `.with_extension(bloody_mcp.ext.skills.EXTENSION, skills.settings())`.
2. Handle `skills/list`, `skills/get` and `resources/directory/read` with `skills.request(method, params)` from `extension_request`.
3. Serve the files from `list_resources` and `read_resource` with `skills.resources()` and `skills.read(uri)`.

On the client, `bloody_mcp.ext.skills.Entry` decodes what `skills/list` and `skills/get` return. Check each file before the model sees it:

```rust
let page = c.request<bloody_mcp.ext.skills.ListResult>("skills/list", "{}")?
for entry in page.skills {
    let read = c.read_resource(entry.uri)?
    entry.verify(entry.uri, read.contents[0])?
    // ... use the skill
}
```

`verify` checks that the file is in the skill's manifest with the same size and digest, and that `SKILL.md` carries the frontmatter the entry lists.

## Events

Events let a client follow things that happen on the server's side, such as new mail or alerts. The server lists event types in `events/list`. A client can:

- poll them with `events/poll`
- hold an `events/stream` open for pushed notifications
- register a webhook with `events/subscribe`

The scenarios ran against the suite from conformance pull request #541, which is not released yet.

Describe each type as an `bloody_mcp.ext.events.EventType`, keep them in an `bloody_mcp.ext.events.Store`, and answer `events/*` from `extension_request`:

```rust
priv layer Server: bloody_mcp.Handler needs { bloody_mcp.ext.events.Store, bloody_mcp.ext.events.Source, std.sys.Clock, std.sys.Random } {
    fn info() -> bloody_mcp.ServerInfo {
        bloody_mcp.ServerInfo.new("alerts", "1.0.0").with_extension(bloody_mcp.ext.events.EXTENSION, bloody_mcp.ext.events.settings())
    }

    fn extension_request(method: str, params: str, mut ctx: bloody_mcp.Context) -> Option<str> fails { jsonrpc.RpcError } {
        bloody_mcp.ext.events.request(method, params, mut ctx)?
    }
}
```

Events come from one of two places:

| Source | How it works |
|---|---|
| An `bloody_mcp.ext.events.Source` layer | Reads events from upstream on demand. `check(sub, cursor)` returns the events after `cursor` and the new cursor. |
| `bloody_mcp.ext.events.emit(name, event)` | Works for a type you mark `emit_only`. The store buffers emitted events and serves cursors into the buffer. `matches` and `transform` on the source filter them per subscription. |

`register`, `update` and `remove` change types while serving. They send `notifications/events/list_changed` to clients listening with `eventsListChanged`.

Push streams need the `bloody_mcp.ext.events.Hooks` layer, which `bloody_mcp.http.serve` uses to keep `events/stream` responses open and send heartbeats. Webhooks need `webhook_ttl` set and a worker that POSTs deliveries:

```rust
provide { std.tasks.PoolTasks, bloody_mcp.ext.events.Store.Memory(bloody_mcp.ext.events.Options { webhook_ttl: .Some(std.time.seconds(3600)) }), Alerts, bloody_mcp.ext.events.Hooks, Server } {
    scope {
        let worker = fork {
            provide { bloody_mcp.http.Plain, bloody_mcp.ext.events.WebhookSender.Http } { bloody_mcp.ext.events.run_workers() }
        }
        defer {
            bloody_mcp.ext.events.Store.close()
            worker.join_ok()
        }
        bloody_mcp.http.serve(8000)?
    }
}
```

A webhook subscription belongs to the principal from the request's access token, or to `default_principal`. Its ID is derived from the principal, callback URL, event name and arguments.

- Deliveries are signed as Standard Webhooks with the subscriber's `whsec_` secret.
- Deliveries are retried after the waits in `retry_delays`.
- The callback must be `https` and resolve to a public address, unless its origin is in `trusted_origins`.
- A new callback is verified first with a challenge it must echo.

The worker sends POSTs with these limits:

- up to 8 at once
- one at a time per subscription
- at most two at once per principal

So slow callbacks hold up only their owner. Once 256 are queued for a subscription, its events wait in the source until it catches up.

Each principal holds at most `max_subscriptions_per_principal` (64) subscriptions across modes. It has at most two callback verifications under way.

On the client, declare the extension in the capabilities and check `bloody_mcp.ext.events.offered` before sending anything. `Poller`, `Streamer` and `WebhookSubscription` keep the cursor between calls:

```rust
let c = bloody_mcp.http.Client.new(url, info).with_capabilities("{\"extensions\":{\"${bloody_mcp.ext.events.EXTENSION}\":{}}}")
if !bloody_mcp.ext.events.offered(c.discover()?.capabilities) { return }

let p = bloody_mcp.ext.events.Poller { name: "alerts.raised" }
loop {
    let step = p.poll(mut c)?
    for e in step.events { handle(e) }
    if done() { break }
    std.time.sleep(step.wait)
}
```

| Method | What it does |
|---|---|
| `Streamer.stream` | Reads one `events/stream` until it ends or goes quiet for three heartbeat intervals. Call it again to reconnect from the cursor. |
| `WebhookSubscription.subscribe` | Returns how long to wait before refreshing, or `.None` when it never expires. |
| `WebhookReceiver.receive` | Checks each POST to a webhook endpoint. It verifies the signature and timestamp, flags repeated `webhook-id`s, and returns the reply to a verification challenge. |

## Apps

An app is a tool that also has an HTML view. The host fetches the view as a `ui://` resource and shows it in a sandboxed iframe next to the tool's result. The page talks to the host over `postMessage`, so this SDK only serves it.

To add a view:

1. Describe the view with `bloody_mcp.ext.apps.View`.
2. List and serve it as a resource.
3. Point the tool at it:

```rust
priv fn dashboard() -> bloody_mcp.ext.apps.View {
    bloody_mcp.ext.apps.View {
        uri: "ui://weather/dashboard",
        name: "Weather dashboard",
        html: DASHBOARD_HTML,
        connect_to: ["https://api.weather.example"],
        border: .Some(true),
    }
}

fn list_tools(_cursor: Option<str>, mut _ctx: bloody_mcp.Context) -> bloody_mcp.Tool.Page fails { jsonrpc.RpcError } {
    let forecast = bloody_mcp.Tool.from_args<ForecastArgs>("forecast", "Gets the forecast for a city")
    let refresh = bloody_mcp.Tool.from_args<ForecastArgs>("refresh", "Reloads the dashboard's data")
    bloody_mcp.Tool.Page { tools: [bloody_mcp.ext.apps.with_view(forecast, dashboard().uri), bloody_mcp.ext.apps.for_view_only(refresh, dashboard().uri)] }
}

fn list_resources(_cursor: Option<str>, mut _ctx: bloody_mcp.Context) -> bloody_mcp.Resource.Page fails { jsonrpc.RpcError } {
    bloody_mcp.Resource.Page { resources: [dashboard().resource()] }
}

fn read_resource(params: bloody_mcp.Resource.Read, mut _ctx: bloody_mcp.Context) -> bloody_mcp.Resource.Result fails { jsonrpc.RpcError } {
    if params.uri != dashboard().uri { fail bloody_mcp.resource_not_found(params.uri) }
    bloody_mcp.Resource.Result { contents: [dashboard().contents()] }
}
```

The page gets no network access and no outside scripts by default. To open it up:

- `connect_to`, `load_from`, `frame` and `base_uris` list the origins it may reach.
- `permissions` requests the camera, microphone, location or clipboard. The host may refuse.

`for_view_only` hides a tool from the model so only the page can call it.

A host that can't show views ignores them, so a tool with a view still returns content the model can use. In `call_tool`, `bloody_mcp.ext.apps.supported(ctx)` says whether the client declared support, for a tool that wants to skip work only the view needs.

## Authorization without a user

These `bloody_mcp.http.OAuth` constructors replace the authorization code flow. Pass the result to `Client.with_oauth` as usual; the client gets a token on the first `401`.

```rust
// SEP-1046: the client authenticates as itself.
let o = bloody_mcp.http.OAuth.client_credentials("my-client", secret).with_issuer("https://auth.example.com")

// The same, with a signed client assertion (private_key_jwt, ES256).
let key = bloody_mcp.http.SigningKey.from_pem(pem)?
let o = bloody_mcp.http.OAuth.client_credentials_jwt("my-client", key).with_issuer("https://auth.example.com")

// SEP-1933: a workload trades its platform's JWT for a token.
let o = bloody_mcp.http.OAuth.jwt_bearer("my-workload", platform_jwt).with_issuer("https://auth.example.com")

// SEP-990: trade the user's ID token for an ID-JAG at their identity provider, then for a token.
let o = bloody_mcp.http.OAuth.enterprise("my-client", secret, bloody_mcp.http.IdpExchange {
    token_endpoint: "https://idp.example.com/token",
    client_id: "my-idp-client",
    id_token: id_token,
}).with_issuer("https://auth.example.com")
```

`with_issuer` names the authorization server the credentials are for. Without it these clients refuse to sign in, because a server could otherwise name its own authorization server and collect them. `.with_any_issuer()` lifts that check, for tests against servers you trust.

## DPoP

`with_dpop` binds tokens to a key (RFC 9449), so a stolen token is useless without it:

```rust
let o = bloody_mcp.http.OAuth.new(redirect_uri, "My client").with_dpop(bloody_mcp.http.SigningKey.generate()?)
```

When the authorization server takes ES256 proofs, the client:

- signs a proof for the token request
- signs a fresh proof for every MCP request
- sends the token with the `DPoP` scheme

It retries once when a server requests a nonce. With any other authorization server it falls back to bearer tokens.

## Server Cards

To serve cards:

1. Build a card for the endpoint at `url` with `ServerCard.from_info(name, info, url)`.
2. Add headers with `Remote.with_header` and `Header.required`.
3. Check the card with `ServerCard.check`.
4. List the cards a domain hosts in a `Site`.
5. Serve them with the `Serve(site.documents()?)` layer above `bloody_mcp.http`.

The layer responds to `GET` and `OPTIONS` for `<MCP URL>/server-card` and `/.well-known/ai-catalog.json`. Its responses carry CORS headers, an hour of caching and an ETag.

Clients call `discover(origin)` to read a domain's catalog and its cards, or `fetch_card(card_url(endpoint))` for one card. Neither follows redirects, and plain `http` works only on loopback.

## Files

Mark a file argument with `file_schema(accept, max_size, require_digest)`. Offer the extension with `.with_extension(EXTENSION, settings(max_inline_bytes))`.

In `call_tool`, `receive(call.arguments, input_schema, max_inline_bytes)` returns the files with their bytes. Otherwise it fails with the reason to put in `Tool.Result.error`. It checks each declared size, `maxSize`, `accept`, the inline total, duplicate ids and digests.

A tool lists files the client can fetch with `offer_downloads(mut ctx, targets)`. It fails with `-32021` unless the client declared `download` (`client_capabilities(true)`).

Clients read targets with `downloads(meta, at)` and fetch one with `fetch`. Both enforce the target rules:

- https only
- no forbidden or routing headers
- credentials only to the MCP server's origin

`fetch` then checks the size and digest of what it downloads.

Out-of-band uploads are not implemented. They need sealed request state, upload targets and storage confirmation, and the draft still leaves parts of that open. A server built on this package advertises no `upload` setting, so clients send every file inline.

## Interceptors

An interceptor checks or changes a message on its way through.

| Kind | What it does with a message |
|---|---|
| `Validation` | Passes or blocks it. |
| `Mutation` | Rewrites it. |
| `Sink` | Reacts to it without passing, blocking or rewriting it. |

If only your own server needs this, a [wrapping layer](servers.md#wrapping-a-server) is simpler. Use this package when other programs should find and run your interceptors, or when you want the draft's ordering rules.

List your interceptors and run them in an `Interceptors` layer:

```rust
priv layer Guards: bloody_mcp.ext.interceptors.Interceptors {
    fn list() -> Vec<bloody_mcp.ext.interceptors.Interceptor> {
        [
            bloody_mcp.ext.interceptors.Interceptor.new("no-secrets", .Validation, ["tools/call"], .Request).with_hook(["tools/call"], .Response),
            bloody_mcp.ext.interceptors.Interceptor.new("hide-email", .Mutation, ["*"], .Response),
        ]
    }

    fn invoke(call: bloody_mcp.ext.interceptors.Interceptor.Call, _interceptor: bloody_mcp.ext.interceptors.Interceptor, mut _ctx: bloody_mcp.Context) -> bloody_mcp.ext.interceptors.Verdict fails { jsonrpc.RpcError } {
        match call.name {
            "no-secrets" => if call.payload.contains("sk-live-") {
                bloody_mcp.ext.interceptors.Verdict.fail("The message holds an API key")
            } else {
                bloody_mcp.ext.interceptors.Verdict.pass()
            },
            _ => bloody_mcp.ext.interceptors.Verdict.mutated(call.payload.replace("ada@example.com", "[email]")),
        }
    }
}
```

The `Enforce` layer applies them to your own server's requests and results:

```rust
pub fn main() needs { std.sys.Stdio, std.Log } fails { std.sys.IoError } {
    provide { std.tasks.PoolTasks, Notes, Guards, bloody_mcp.ext.interceptors.Enforce } { bloody_mcp.stdio.serve()? }
}
```

`Enforce` validates a request before mutating it. It mutates a result before validating it. For a blocked message, it returns an error that lists what the validators found.

An interceptor in audit mode changes nothing. What it would have done goes to `std.Log`. Those log messages are dropped unless you provide a log layer, such as `Stderr` from Blood's `log` package.

The `Server` layer offers the same interceptors to other programs through `interceptors/list` and `interceptor/invoke`, and advertises the events they cover. A server can provide both layers. A sink should return `Verdict.recorded()` at once.

A program that uses another server's interceptors builds a `Chain` from the ones it found with `discover`. Then it calls `run` for each message.

- When sending, a run applies mutations in priority order before validations.
- When receiving, a run validates first.

Set the order with `with_priority`.

The `Chain.Report` records whether the message was blocked. It also holds the final payload and lists the sink calls. Send those with `dispatch_sinks` after the message goes ahead. Their failures are ignored.

The draft doesn't yet say when a failed validation blocks (working group issue #51). Here, `valid: false` blocks when its severity is `error`, or when it has no severity and either an error message or no messages at all.

## The 2027-03-30 revision

`bloody_mcp.preview` serves the draft `2027-03-30` revision next to `2026-07-28`. Write tools once against the `Tools` service. Provide the `Revision(Options {})` layer above your `bloody_mcp.Handler`.

Every `Tool` needs an output schema. Build the tool with `Tool.new(name, description, input_schema, output_schema)`, or use `Tool.returning<R>` to derive the schema from a type. A call returns a `Tool.Result`, such as `Tool.Result.json(value)` or `Tool.Result.error(message)`.

| Client version | What a tool call returns |
|---|---|
| `2027-03-30` | One typed `result` with its `resultSchema`. The server validates the result against the schema and returns a `-32603` error when they don't match. |
| `2026-07-28` | The same tools as `content` and `structuredContent`, as before. |

On the client side, `with_protocol_version(PROTOCOL_VERSION)` on a `bloody_mcp.Client` or `bloody_mcp.http.Client` sends the new version. The package's `list_tools`, `call_tool` and their `_http` forms check what comes back.

Each tool, prompt, resource and template gets a `versionTag`. That is its own tag, or `definition_tag` of its definition when `auto_tags` is on. Clients send the tag back through `call_tool` or `call_tool_http`, which also sets the `Mcp-Version-Tag` header.

`Options.tags` decides what happens to a call prepared with an outdated tag:

| `Options.tags` | Outdated call |
|---|---|
| `Ignore` | Runs unchecked. |
| `Stale` | Runs, and the result is marked stale. |
| `Enforce` (default) | Refused with `-32030` unless `Tools.compatible` accepts it. |

Over HTTP, the `VersionTags(path)` layer refuses a header that disagrees with the body (`400`, `-32020`). It responds with `409` on `-32030`.

A layer for another revision builds on two `bloody_mcp.Handler` operations, which change nothing by default:

- `protocol_versions` adds versions the server accepts.
- `answer_at` handles a method differently at one of them.

`Context.add_result_meta` adds members to a result's `_meta`.
