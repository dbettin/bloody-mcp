# Extensions

MCP extensions add features outside the core 2026-07-28 spec. This SDK supports the ones below. Each is opt-in: nothing changes until you turn it on. Support for them is unofficial and their APIs may change as the extensions do.

| Extension | Side | Where | Conformance |
|---|---|---|---|
| Tasks (`io.modelcontextprotocol/tasks`) | server | `mcp.ext` | all 10 scenarios |
| Skills (`io.modelcontextprotocol/skills`, SEP-2640) | server and client | `mcp.ext` | all 3 server and 4 client scenarios |
| Events (`io.modelcontextprotocol/events`, SEP-3415) | server and client | `mcp.ext` | all 5 server and 4 client scenarios of the draft suite |
| Apps (`io.modelcontextprotocol/ui`, SEP-1865) | server | `mcp.ext` | none in the suite; tested against the spec's examples |
| Client credentials (SEP-1046) | client | `mcp.http` | `auth/client-credentials-basic`, `auth/client-credentials-jwt` |
| Workload identity federation (SEP-1933) | client | `mcp.http` | `auth/wif-jwt-bearer` |
| Enterprise-managed authorization (SEP-990) | client | `mcp.http` | `auth/enterprise-managed-authorization` |
| DPoP (SEP-1932) | client | `mcp.http` | `auth/dpop`, `auth/dpop-nonce` |

The server extensions live in the separate `mcp.ext` package. Add it to `package.blood`:

```rust
Dep { name: "mcp.ext", caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler, .Stdio] }
```

## Tasks

A task lets a tool call return at once and finish later. The client polls `tasks/get`, answers input requests with `tasks/update`, and can `tasks/cancel`.

Declare the extension, hand `tasks/*` requests to `mcp.ext.tasks_request`, and start a task from a tool:

```rust
fn info() -> mcp.ServerInfo {
    mcp.ServerInfo {
        implementation: mcp.Implementation { name: "reports", version: "1.0.0" },
        capabilities: mcp.ServerCapabilities {
            tools: .Some(mcp.ListChanged {}),
            extensions: "{\"${mcp.ext.TASKS}\":{}}",
        },
    }
}

fn call_tool(params: mcp.CallToolParams, mut ctx: mcp.Context) -> mcp.CallToolResult fails { jsonrpc.RpcError } {
    if mcp.ext.wants_tasks(ctx) { return mcp.ext.start_task(mut ctx, "report", params.arguments)? }
    // ... answer directly
}

fn extension_request(method: str, params: str, mut ctx: mcp.Context) -> Option<str> fails { jsonrpc.RpcError } {
    mcp.ext.tasks_request(method, params, ctx)?
}
```

Tasks run on workers. Write the work as an `mcp.ext.TaskWork` layer, then start the workers next to the server:

```rust
priv layer Work: mcp.ext.TaskWork needs { mcp.ext.TaskStore, std.sys.Clock } {
    fn run(job: mcp.ext.Job) {
        mcp.ext.task_status(job.task_id, "building the report")
        if mcp.ext.task_sleep(job.task_id, 2000) {
            mcp.ext.task_complete(job.task_id, mcp.CallToolResult.text("done"))
        }
    }
}

provide { std.tasks.PoolTasks, mcp.ext.TaskStore.Memory(.Some(600_000), 100), Work, Reports } {
    scope {
        let workers = fork { mcp.ext.run_task_workers(4) }
        defer {
            mcp.ext.TaskStore.close()
            workers.join_ok()
        }
        mcp.http.serve(8000)?
    }
}
```

`TaskStore.Memory(ttl_ms, poll_interval_ms)` keeps tasks in memory for `ttl_ms` after they're created, and at most 1,000 per owner. A task belongs to the principal that created it; others get `Task not found`. `task_sleep` returns `false` once the task is cancelled, so work stops early. `task_input` asks the client for input and waits for `tasks/update`.

## Skills

Skills are folders with a `SKILL.md` and supporting files that a server offers to the client's model. `mcp.ext.Skills` builds the catalog from files, checks names and frontmatter, and computes each file's SHA-256 digest:

```rust
let skills = mcp.ext.Skills.new([
    mcp.ext.SkillFile.text("refunds/SKILL.md", "---\nname: refunds\ndescription: Process customer refunds.\n---\n# Refunds\n"),
    mcp.ext.SkillFile.text("refunds/templates/email.md", "Your refund is on its way.\n"),
])?
```

Declare `skills.capability()` under `mcp.ext.SKILLS`, answer `skills/list`, `skills/get` and `resources/directory/read` with `skills.request(method, params)` from `extension_request`, and serve the files from `list_resources` and `read_resource` with `skills.resources()` and `skills.read(uri)`.

On the client, `mcp.ext.SkillEntry` decodes what `skills/list` and `skills/get` return. Check each file before the model sees it:

```rust
let page = c.request<mcp.ext.ListSkillsResult>("skills/list", "{}")?
for entry in page.skills {
    let read = c.read_resource(entry.uri)?
    if entry.verify(entry.uri, read.contents[0]) is .Err(why) { continue }
    // ... use the skill
}
```

`verify` checks that the file is in the skill's manifest with the same size and digest, and that `SKILL.md` carries the frontmatter the entry lists.

## Events

Events let a client follow things that happen on the server's side, such as new mail or alerts. The server lists event types in `events/list`; a client polls them with `events/poll`, holds an `events/stream` open for pushed notifications, or registers a webhook with `events/subscribe`. The scenarios ran against the suite from conformance pull request #541, which is not released yet.

Describe each type as an `mcp.ext.EventType`, keep them in an `mcp.ext.EventStore`, and answer `events/*` from `extension_request`:

```rust
fn info() -> mcp.ServerInfo needs { mcp.ext.EventStore } {
    mcp.ServerInfo {
        implementation: mcp.Implementation { name: "alerts", version: "1.0.0" },
        capabilities: mcp.ServerCapabilities { extensions: "{\"${mcp.ext.EVENTS}\":${mcp.ext.events_capability()}}" },
    }
}

fn extension_request(method: str, params: str, mut ctx: mcp.Context) -> Option<str> fails { jsonrpc.RpcError } {
    mcp.ext.events_request(method, params, mut ctx)?
}
```

Events come from one of two places. An `mcp.ext.EventSource` layer reads them from upstream on demand: `check(sub, cursor)` returns the events after `cursor` and the new cursor. Or mark a type `emit_only` and call `mcp.ext.emit_event(name, event)`; the store buffers emitted events and serves cursors into the buffer, and `matches` and `transform` on the source filter them per subscription. `register_event`, `update_event` and `remove_event` change types while serving and send `notifications/events/list_changed` to clients listening with `eventsListChanged`.

Push streams need the `mcp.ext.EventHooks` layer, which `mcp.http.serve` uses to keep `events/stream` responses open and send heartbeats. Webhooks need `webhook_ttl_ms` set and a worker that POSTs deliveries:

```rust
provide { std.tasks.PoolTasks, mcp.ext.EventStore.Memory(mcp.ext.EventsOptions { webhook_ttl_ms: .Some(3_600_000) }), Alerts, mcp.ext.EventHooks, Server } {
    scope {
        let worker = fork {
            provide { mcp.http.Plain, mcp.ext.WebhookSender.Http } { mcp.ext.run_event_workers() }
        }
        defer {
            mcp.ext.EventStore.close()
            worker.join_ok()
        }
        mcp.http.serve(8000)?
    }
}
```

A webhook subscription belongs to the principal from the request's access token (or `default_principal`), and its ID is derived from the principal, callback URL, event name and arguments. Deliveries are signed as Standard Webhooks with the subscriber's `whsec_` secret and retried after the waits in `retry_delays_ms`. The callback must be `https` and resolve to a public address unless its origin is in `trusted_origins`. A new callback is verified first with a challenge it must echo.

On the client, declare the extension in the capabilities and check `mcp.ext.offers_events` before sending anything. `EventPoller`, `EventStreamer` and `WebhookSubscription` keep the cursor between calls:

```rust
let c = mcp.http.Client.new(url, info).with_capabilities("{\"extensions\":{\"${mcp.ext.EVENTS}\":{}}}")
if !mcp.ext.offers_events(c.discover()?.capabilities) { return }

let p = mcp.ext.EventPoller { name: "alerts.raised" }
loop {
    let step = p.poll(mut c)?
    for e in step.events { handle(e) }
    std.time.sleep(std.time.millis(step.wait_ms.to_i64()))
}
```

`EventStreamer.stream` reads one `events/stream` until it ends or goes quiet for three heartbeat intervals; call it again to reconnect from the cursor. `WebhookSubscription.subscribe` returns how long to wait before refreshing. A webhook endpoint checks each POST with `WebhookReceiver.receive`, which verifies the signature and timestamp, flags repeated `webhook-id`s, and gives the answer to a verification challenge.

## Apps

An app is a tool that also has an HTML view. The host fetches the view as a `ui://` resource and shows it in a sandboxed iframe next to the tool's result; the page talks to the host over `postMessage`, so this SDK only serves it. Describe the view with `mcp.ext.AppView`, list and serve it as a resource, and point the tool at it:

```rust
priv fn dashboard() -> mcp.ext.AppView {
    mcp.ext.AppView {
        uri: "ui://weather/dashboard",
        name: "Weather dashboard",
        html: DASHBOARD_HTML,
        connect_to: ["https://api.weather.example"],
        border: .Some(true),
    }
}

fn list_tools(_cursor: Option<str>) -> mcp.ListToolsResult fails { jsonrpc.RpcError } {
    let forecast = mcp.Tool.of<ForecastArgs>("forecast", "Gets the forecast for a city")
    let refresh = mcp.Tool.of<ForecastArgs>("refresh", "Reloads the dashboard's data")
    mcp.ListToolsResult { tools: [mcp.ext.with_view(forecast, dashboard().uri), mcp.ext.for_view_only(refresh, dashboard().uri)] }
}

fn list_resources(_cursor: Option<str>) -> mcp.ListResourcesResult fails { jsonrpc.RpcError } {
    mcp.ListResourcesResult { resources: [dashboard().resource()] }
}

fn read_resource(params: mcp.ReadResourceParams, mut _ctx: mcp.Context) -> mcp.ReadResourceResult fails { jsonrpc.RpcError } {
    if params.uri != dashboard().uri { fail mcp.resource_not_found(params.uri) }
    mcp.ReadResourceResult { contents: [dashboard().contents()] }
}
```

The page gets no network access and no outside scripts by default. `connect_to`, `load_from`, `frame` and `base_uris` list the origins it may reach, and `permissions` asks for the camera, microphone, location or clipboard, which the host may refuse. `for_view_only` hides a tool from the model so only the page can call it.

A host that can't show views ignores them, so a tool with a view still returns content the model can use. In `call_tool`, `mcp.ext.shows_apps(ctx)` says whether the client declared support, for a tool that wants to skip work only the view needs.

## Authorization without a user

These `mcp.http.OAuth` constructors replace the authorization code flow. Pass the result to `Client.with_oauth` as usual; the client gets a token on the first `401`.

```rust
// SEP-1046: the client authenticates as itself.
let o = mcp.http.OAuth.client_credentials("my-client", secret).with_issuer("https://auth.example.com")

// The same, with a signed client assertion (private_key_jwt, ES256).
let key = mcp.http.SigningKey.from_pem(pem)?
let o = mcp.http.OAuth.client_credentials_jwt("my-client", key).with_issuer("https://auth.example.com")

// SEP-1933: a workload trades its platform's JWT for a token.
let o = mcp.http.OAuth.jwt_bearer("my-workload", platform_jwt).with_issuer("https://auth.example.com")

// SEP-990: trade the user's ID token for an ID-JAG at their identity provider, then for a token.
let o = mcp.http.OAuth.enterprise("my-client", secret, mcp.http.IdpExchange {
    token_endpoint: "https://idp.example.com/token",
    client_id: "my-idp-client",
    id_token: id_token,
}).with_issuer("https://auth.example.com")
```

`with_issuer` names the authorization server the credentials are for. Without it these clients refuse to sign in, because a server could otherwise name its own authorization server and collect them. `.with_any_issuer()` lifts that check, for tests against servers you trust.

## DPoP

`with_dpop` binds tokens to a key (RFC 9449), so a stolen token is useless without it:

```rust
let o = mcp.http.OAuth.new(redirect_uri, "My client").with_dpop(mcp.http.SigningKey.generate()?)
```

When the authorization server takes ES256 proofs, the client signs a proof for the token request and a fresh one for every MCP request, and sends the token with the `DPoP` scheme. It retries once when a server asks for a nonce. With any other server it falls back to bearer tokens.

