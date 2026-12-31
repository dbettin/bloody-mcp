# HTTP and authorization

`bloody_mcp.http` implements the 2026-07-28 Streamable HTTP transport. The protocol is stateless: each JSON-RPC message is its own `POST`, and there are no sessions or `Mcp-Session-Id`.

## Serving

This serves the README's [`Weather` handler](../README.md#quick-start) at `http://127.0.0.1:8000/mcp`:

```rust
pub fn main() needs { std.sys.Net, std.sys.Poll, std.sys.Clock, std.sys.Random, bloody_mcp.http.Hooks } fails { std.sys.IoError } {
    provide { std.tasks.PoolTasks, Weather } { bloody_mcp.http.serve(8000)? }
}
```

The function that calls `serve` lists `bloody_mcp.http.Hooks` in its `needs`. The program root fills it with `Hooks.None` unless an extension, such as events, provides its own.

`serve` listens on loopback and answers `POST /mcp`. Pass `bloody_mcp.http.Options` to change it:

| Field | Default | Meaning |
|---|---|---|
| `address` | `127.0.0.1` | The IPv4 address to listen on. Use `0.0.0.0` for every interface. |
| `path` | `/mcp` | The endpoint path. |
| `allowed_hosts` | none | Host names allowed in the `Host` header besides loopback ones. Any other gets `403`. A server reached by name, such as `mcp.example.com`, lists it here. |
| `allowed_origins` | none | Browser origins allowed besides loopback ones. Any other `Origin` gets `403`, which blocks DNS rebinding. The endpoint sends no CORS headers, so a page on another origin needs a proxy that adds them. |
| `auth` | none | Require bearer tokens (below). |
| `threads` | 1 | Threads that accept connections (below). |
| `workers` | 16 | Requests each server thread runs at once on worker tasks, up to `bloody_mcp.http.MAX_WORKERS`. `0` runs handlers on the server thread (below). |

A server for other machines sets both `address` and `allowed_hosts`:

```rust
bloody_mcp.http.serve(8000, bloody_mcp.http.Options { address: "0.0.0.0", allowed_hosts: ["mcp.example.com"] })?
```

The HTTP client is stricter about where it connects: it allows plain `http://` and private addresses only for a loopback URL ([Clients](clients.md#over-http)).

By default `serve` accepts connections on one thread and runs requests on up to 16 worker tasks, so the caller provides `std.tasks.PoolTasks`.

- A slow handler holds up only its own request.
- A client that closes the connection cancels its request: `ctx.cancelled()` turns true.

With `workers: 0`, handlers run on the server thread instead. That serves about twice as many requests per second on several threads ([Benchmarks](benchmarks.md)). On the server thread:

- A slow handler holds up every request on its thread.
- Progress arrives only with the result.
- Hanging up doesn't cancel.

It suits servers whose handlers return quickly.

To use every core, set `threads`:

```rust
provide { std.tasks.PoolTasks, Notes } { bloody_mcp.http.serve(8000, bloody_mcp.http.Options { threads: std.tasks.Tasks.width() })? }
```

Each thread accepts its own connections on the same port (`SO_REUSEPORT`). All of them call the same handler, so a handler layer may keep state only in `std.sync` types such as `Mutex`.

A change notification reaches listen streams on the same thread at once. It reaches those on other threads within 20 ms.

### In your own server

To serve MCP next to your own pages, provide the `bloody_mcp.http.Endpoint` layer in your `http` server and send it the requests for its path. With `workers: 0` it runs handlers on the server thread, so it needs no worker lane and leaves yours free for other routes:

```rust
provide {
    Notes,
    bloody_mcp.http.Hooks.None,
    bloody_mcp.http.Tokens.None,
    bloody_mcp.http.Fanout.None,
    bloody_mcp.http.Listeners.Local,
    bloody_mcp.http.Runner.Pool,
    bloody_mcp.http.Endpoint(bloody_mcp.http.Options { workers: 0, allowed_hosts: ["mcp.example.com"] }),
    http.WorkerLane.None,
    http.PipeLane.None,
    http.Ticker.None,
} {
    http.serve_exchange(port, http.ServeOptions { addr: http.ANY_ADDR })?
}
```

The function needs `http.SseHub`; provide `http.SseHub.Memory(http.SseHubConfig {})` at the program root. List every public host name in `allowed_hosts`, or requests to it get `403`.

To run handlers on workers instead:

1. Provide `bloody_mcp.http.Lane(options)` as the `http.WorkerLane`.
2. Fork `bloody_mcp.http.run_requests(options)` in the same scope as the server.
3. Provide `bloody_mcp.http.HangUps` around the `http.serve_exchange` call. Without it, a client that hangs up doesn't cancel its request.
4. Call `bloody_mcp.http.stop_requests()` when the server returns, so the workers end.

`Handler.watch` runs only if you also fork `bloody_mcp.watch_changes`.

`bloody_mcp.http.answer` answers a single request body without a server, which is how the tests drive it.

## What the endpoint checks

Before a request reaches your handler, the endpoint refuses it when:

- `Host` or `Origin` names one that isn't allowed, or `Origin` is sent twice (`403`);
- `Content-Type` isn't `application/json` (`415`);
- `MCP-Protocol-Version`, `Mcp-Method` or `Mcp-Name` is missing, sent twice or disagrees with the body (`400`, `-32020`);
- an argument marked `x-mcp-header` in the tool's schema has a missing or different `Mcp-Param-*` header (`400`, `-32020`);
- the body has no `_meta`, the wrong version or no client capabilities (`400`, `-32602` or `-32022`).

An unknown method gets `404`. A request that needs a client capability the client didn't declare gets `400` with `-32021`.

`Mcp-Name` is the tool or prompt name for `tools/call` and `prompts/get`, and the resource URI for `resources/read`. With `curl`:

```sh
curl http://127.0.0.1:8000/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -H 'MCP-Protocol-Version: 2026-07-28' -H 'Mcp-Method: tools/call' -H 'Mcp-Name: add' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"add","arguments":{"a":2,"b":3},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}'
```

Header values must be printable ASCII. Anything else arrives base64-encoded as `=?base64?…?=`. Integer arguments match their header by value (`42` and `42.0`). Strings and booleans must match exactly.

## Limits

| Limit | Value | What happens past it |
|---|---|---|
| `bloody_mcp.stdio.MAX_LINE_BYTES`, one stdio line, both sides | 16 MiB | the connection ends with an `Invalid` I/O error |
| `bloody_mcp.http.MAX_JSON_BODY`, a JSON response the HTTP client reads | 16 MiB | the request fails with `PayloadTooLarge` |
| A response from an authorization server | 1 MiB | authorization fails |
| `bloody_mcp.MAX_ARGUMENTS`, arguments to `prompts/get` or `completion/complete` | 256 | `-32602` Invalid params |
| `bloody_mcp.MAX_INPUT_ROUNDS`, `input_required` rounds per request | 10 | the client gives up |
| Requests waiting for a worker, per server thread | 64 requests or 64 MiB | `503` with `Retry-After` |
| `bloody_mcp.MAX_RESOURCE_SUBSCRIPTIONS`, resource URIs in one `subscriptions/listen` | 256 | `-32602` Invalid params |
| `bloody_mcp.STATE_TTL`, how long sealed `requestState` stays valid | 10 minutes | `-32602` Invalid params |

## Responses

The response to a request is one JSON object. It becomes an SSE stream when both of these hold:

- The client accepts `text/event-stream`.
- The handler reports progress or log messages before it finishes.

The stream carries those messages as they happen and ends with the result. Closing that stream cancels the request.

`subscriptions/listen` opens an SSE stream that stays open until the client closes it or the access token that opened it expires.

A stream with nothing to send gets an SSE comment every 15 seconds, so proxies don't close it.

## Authorization

The SDK checks access tokens. It doesn't issue them, so you also need an OAuth authorization server, such as your identity provider.

Set `auth` and call `serve_authorized` to require an OAuth access token on every request:

```rust
let auth = bloody_mcp.http.Auth {
    resource: "https://notes.example.com/mcp",
    authorization_servers: ["https://auth.example.com"],
    scopes_supported: ["notes:read", "notes:write"],
    required_scopes: ["notes:read"],
}
provide { std.tasks.PoolTasks, Notes, CheckTokens } {
    bloody_mcp.http.serve_authorized(8000, bloody_mcp.http.Options { auth: .Some(auth) })?
}
```

The endpoint then:

- serves the protected resource metadata (RFC 9728) at `/.well-known/oauth-protected-resource/mcp`;
- answers a request with no token, a bad token, a token for another resource or an expired token with `401`;
- answers a token missing a required scope with `403`;
- answers a malformed or repeated `Authorization` header with `400`;
- puts a `WWW-Authenticate` header on each that points clients at the metadata.

If one scope includes others, list them in `scope_hierarchy`. A token with the first scope then passes checks for the rest:

```rust
scope_hierarchy: [("notes:admin", ["notes:read", "notes:write"])],
```

`offline_access` is left out of the metadata and the challenges, because refresh tokens are between the client and the authorization server.

When the token behind a `subscriptions/listen` stream expires, the client gets the final response to that request and no more notifications.

Tokens are checked by the `bloody_mcp.http.Tokens` service. Implement it to introspect the token at your authorization server or to verify a signed JWT:

```rust
priv layer CheckTokens: bloody_mcp.http.Tokens {
    fn verify(token: str) -> bloody_mcp.AuthInfo fails { bloody_mcp.http.Tokens.Error } {
        // look the token up
        bloody_mcp.AuthInfo {
            token: token.clone(),
            client_id: "my-app",
            subject: "user-42",
            scopes: ["notes:read"],
            expires_at: 1_900_000_000,
            resource: .Some("https://notes.example.com/mcp"),
        }
    }
}
```

The default layer, `bloody_mcp.http.Tokens.None`, refuses every token. A handler reads the verified token with `ctx.auth_info()`.

If your authorization server issues JWT access tokens (RFC 9068), `bloody_mcp.http.Tokens.Jwt` checks them against the keys it publishes:

```rust
let trust = bloody_mcp.http.Trust {
    issuer: "https://auth.example.com",
    audience: "https://notes.example.com/mcp",
    keys: bloody_mcp.http.KeySet.fetch("https://auth.example.com/.well-known/jwks.json")?,
}
provide { std.tasks.PoolTasks, Notes, bloody_mcp.http.Tokens.Jwt(trust) } {
    bloody_mcp.http.serve_authorized(8000, bloody_mcp.http.Options { auth: .Some(auth) })?
}
```

It accepts ES256, ES384, RS256 to RS512 and PS256 to PS512 signatures. It refuses:

- `none`
- shared-secret algorithms
- a key used with an algorithm it wasn't published for

| Claim | Rule |
|---|---|
| `iss` | Must equal `issuer`. |
| `aud` | Must hold `audience`. |
| `exp` | Required. |
| `exp`, `nbf`, `iat` | Allow `leeway` of clock skew, 60 seconds by default. |
| `scope` or `scp` | Gives the scopes. |
| `client_id` or `azp` | Gives the client. |
| `sub` | Gives the subject. |

`KeySet.parse` reads a JWK Set you already have.

`Tokens.Jwt` keeps the keys it starts with. When the authorization server rotates its keys, use `Tokens.RotatingJwt(trust)` instead. It reads them again:

- every 10 minutes
- when a token names a key it doesn't have, but never more than once every 30 seconds

If a read fails, it keeps the keys it has. Tell it where to read them in a `KeySource` layer:

```rust
priv layer Published: bloody_mcp.http.KeySource needs { std.sys.Net, std.sys.Poll, std.sys.Clock, std.sys.Random, std.sys.Dns, std.sys.TlsRoots } {
    fn read() -> bloody_mcp.http.KeySet fails { jsonrpc.Error, http.ClientError } {
        provide { http.tls.Live, http.DnsLookup } {
            bloody_mcp.http.KeySet.fetch("https://auth.example.com/.well-known/jwks.json", std.time.seconds(5))?
        }
    }
}

provide { std.tasks.PoolTasks, Notes, Published } {
    provide { bloody_mcp.http.Tokens.RotatingJwt(trust) } {
        bloody_mcp.http.serve_authorized(8000, bloody_mcp.http.Options { auth: .Some(auth) })?
    }
}
```

Tokens signed with a new key wait for the read, so give `fetch` a short timeout. The server doesn't report a failed read; log it in `read` if you want to know.

A tool that needs more than the endpoint's `required_scopes` asks for them itself:

```rust
"delete_note" => {
    ctx.require_scopes(["notes:write"])?
    // ...
},
```

When the token lacks one, the endpoint responds with `403` and an `insufficient_scope` challenge. Its `scope` lists the endpoint's required scopes, the token's current scopes and the missing ones. A client that requests a new token with them keeps the access it had. The Blood OAuth client handles this and retries once.

Check scopes before the tool reports progress. Once progress has gone out on an SSE stream, the client gets the error in the stream instead of a `403`.

Over stdio, where there is no token, `require_scopes` always passes.

Set `subject` to the user the token stands for, such as the JWT's `sub` claim. Tasks and event subscriptions belong to the client and subject, so they survive a token refresh. Without a subject they belong to the exact token, and a refreshed token can't see them.

The SDK doesn't include an authorization server. For the client side, see [Clients](clients.md#authorization).
