# Clients

There are two clients:

- `bloody_mcp.Client<T>` works over any `bloody_mcp.Transport`. `bloody_mcp.stdio.with_client` starts a server process and gives you a client for it.
- `bloody_mcp.http.Client` talks to a Streamable HTTP endpoint. It has the same request methods, plus `call_tool_with` and `request_with` for progress, `listen` for change notifications, and OAuth.

Every request carries the 2026-07-28 `_meta`: the protocol version, the client's capabilities and its `Implementation`. There is no connect step.

## Calling a server

```rust
let info = bloody_mcp.Implementation { name: "my-client", version: "1.0.0" }
provide { bloody_mcp.ClientHandler.Refuse } {
    let summary: str = bloody_mcp.stdio.with_client(std.sys.command("/path/to/server"), info) { c =>
        let found = c.discover()?
        let result = c.call_tool("add", r#"{"a":40,"b":2}"#)?
        result.text_content()
    }?
}
```

`bloody_mcp.stdio.with_client` stops the server when the body returns, whether it succeeded or failed.

| Method | Request |
|---|---|
| `discover()` | `server/discover` |
| `list_tools(cursor)`, `call_tool(name, arguments)` | `tools/list`, `tools/call` |
| `list_resources(cursor)`, `list_resource_templates(cursor)`, `read_resource(uri)` | `resources/*` |
| `list_prompts(cursor)`, `get_prompt(name, arguments)` | `prompts/*` |
| `request<R>(method, params)` | any method, decoding the result as `R` |

A JSON-RPC error from the server fails with `jsonrpc.Error`, whose `code` and `message` are the server's. `c.server_info()` returns the server's `Implementation` once it has answered.

## Timeouts

`with_timeout` sets how long either client waits for the server; `.None` waits forever, and progress restarts the wait.

```rust
let c = bloody_mcp.http.Client.new(url, info).with_timeout(.Some(std.time.seconds(30)))
```

`bloody_mcp.Client` waits 120 seconds for each message. When that runs out, it sends `notifications/cancelled` and fails with a `TimedOut` I/O error. You can keep using the client.

`bloody_mcp.http.Client` waits 120 seconds for a response to start and 60 seconds between pieces of a streamed one. Then it closes the connection, which cancels the request.

## Over HTTP

```rust
let c = bloody_mcp.http.Client.new("http://127.0.0.1:8000/mcp", info)
provide { bloody_mcp.http.Plain, bloody_mcp.ClientHandler.Refuse } {
    for t in c.list_tools()?.tools { std.sys.Stdio.write_out("${t.name}\n")? }
}
```

`bloody_mcp.http.Plain` provides plain-HTTP connections and DNS (`http.TlsNone` and `http.DnsLookup`). `Client.new` allows `http://` only for loopback hosts.

For `https://`:

1. Add Blood's TLS package with `blood pkg add http.tls --caps Clock,Fs,Net,Process,Random,Scheduler`.
2. Provide `http.tls.Live` and `http.DnsLookup` instead of `bloody_mcp.http.Plain`.

`http.tls.Live` also needs `std.sys.TlsRoots`.

`with_config(http.StreamConfig { allow_http: true, allow_private_ips: true })` allows plain HTTP on a private network.

The HTTP client also:

- sends `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` on every request;
- copies tool arguments marked with `x-mcp-header` into `Mcp-Param-*` headers, using the schemas from the last `list_tools`; when the server refuses them, it reads the tool list and tries once more;
- drops tools whose `x-mcp-header` annotations are invalid;
- sends a request again once when the server refuses the version but lists 2026-07-28.

Send any other header, such as a token you already have, with `with_header`:

```rust
let c = bloody_mcp.http.Client.new(url, info).with_header("Authorization", "Bearer $token")
```

HTTP client methods need `std.sys.Random` besides the network services, for the OAuth flow below.

## Authorization

When a server requires authorization, give the client an `bloody_mcp.http.OAuth`. On a `401`, or a `403` asking for more scopes, the client:

1. reads the server's protected resource metadata and checks that it names this server;
2. reads the authorization server's metadata and checks its `issuer`;
3. uses pre-registered credentials, a client ID metadata document, or registers itself;
4. sends the user to sign in with PKCE, checking `state` and `iss` on the way back;
5. exchanges the code for a token and sends the request again.

When it already has a refresh token from the same authorization server, it tries that first. It signs in only if the refresh fails.

A `403` for more scopes works differently:

- The client always signs in again, since a refresh can't widen scopes.
- If the new token still isn't enough, the same request signs in again, but only for scopes it hasn't requested yet.
- The same request signs in at most three times in all.

Scopes come from the challenge, joined with those the client requested before. Without them, scopes come from the server's metadata. `offline_access` is added when the authorization server supports it.

When the server lists several authorization servers, the client picks one in this order:

1. the one its credentials are for
2. the one it already has a token from
3. the first one

If the server moves to another authorization server, the client drops its old registration and token. It starts again there.

```rust
let oauth = bloody_mcp.http.OAuth.new("http://localhost:8765/callback", "notes-app")
let c = bloody_mcp.http.Client.new(url, info).with_oauth(oauth)
```

The redirect URI must be HTTPS or on `localhost`, `127.0.0.1` or `[::1]`. The MCP specification doesn't allow custom schemes such as `myapp://`.

### Identifying the client

An authorization server needs to know which app is asking. The client tries these in order:

| Option | What you do |
| --- | --- |
| `with_credentials(issuer, id, secret)` | Register the app at `issuer` ahead of time. The client sends these credentials only there and fails if the MCP server names another authorization server. |
| `with_client_metadata_url(url)` | Host a client ID metadata document (CIMD) at `url`. The URL is the client ID at every authorization server that supports these documents. |
| Neither | Nothing. The client registers itself with dynamic client registration, which 2026-07-28 deprecates. |

If none of them works, the error names the authorization server. Ask the user for a client ID from there and pass it to `with_credentials`.

`client_metadata` returns the document to host. Serve it as `application/json` at exactly that URL, which must be HTTPS with a path:

```rust
let oauth = bloody_mcp.http.OAuth.new("http://localhost:8765/callback", "notes-app")
    .with_client_metadata_url("https://notes.example.com/oauth/client.json")
let document: str = oauth.client_metadata()?
```

A client that can keep a private key, such as a web app, can prove who it is by signing. Add `with_client_key(key)` before calling `client_metadata`. Load the key with `SigningKey.from_pem` so that it stays the same between runs.

With a key:

- The document holds the public key.
- The client signs its token requests with `private_key_jwt`.
- An authorization server that doesn't list `private_key_jwt` can't use the document. The client registers itself there instead.

`with_client_key` also works with `with_credentials` when there is no secret.

### Security checks

The client refuses:

- an authorization server that doesn't support PKCE with `S256`
- an authorization server whose endpoints aren't HTTPS, except plain `http://` on `localhost`, `127.0.0.1` and `[::1]`
- a token whose type is neither `Bearer` nor, with [DPoP](extensions.md#dpop), `DPoP`

OAuth requests always use these rules, even when the MCP connection itself allows cleartext.

### Signing in

Signing in is the app's job. Implement `authorize` in your `bloody_mcp.ClientHandler` layer. It should:

1. Send the user to the URL, usually in a browser.
2. Wait for the redirect to `redirect_uri`.
3. Return the full redirect URL.

In this sketch, `wait_for_callback` stands for your own code.

```rust
priv layer Browser: bloody_mcp.ClientHandler {
    fn answer(request: bloody_mcp.InputRequest) -> str fails { jsonrpc.RpcError } {
        fail jsonrpc.RpcError.method_not_found_name(request.method)
    }

    fn authorize(url: str) -> str fails { jsonrpc.RpcError } {
        // open `url` in a browser and wait for the redirect to the callback
        wait_for_callback(url)
    }
}
```

The default `authorize` fails, so a client without one stops with the server's challenge. For an authorization server that approves without a user, such as a test server, `bloody_mcp.http.authorization_redirect(url)` follows the URL one step and returns the redirect.

### Staying signed in

Tokens last as long as the client value unless you store them. Implement `save_tokens` in the same layer; the client calls it after every new or refreshed token. Pass the latest text to `with_saved` on the next run:

```rust
priv layer Browser(move path: str): bloody_mcp.ClientHandler needs { std.sys.Fs } {
    // answer and authorize as above

    fn save_tokens(saved: str) {
        let _ = try std.sys.Fs.write(path, std.bytes.of_str(saved))
    }
}

let saved: str = (try std.sys.Fs.read_text(path)).ok() ?? ""
let oauth = bloody_mcp.http.OAuth.new("http://localhost:8765/callback", "notes-app").with_saved(saved)
```

The text holds the access and refresh tokens and the client's registration. Keep it where you'd keep a password, such as a file only the user can read. It leaves out credentials you passed in.

The client uses the text only for the MCP server URL, authorization server and client ID it was saved for. For any other, or when the text can't be read, the user signs in again.

## Progress and notifications

`call_tool_with` asks for progress and passes each notification the server streams before the result to a closure:

```rust
let result = c.call_tool_with("countdown", r#"{"n":5}"#) { n =>
    if bloody_mcp.Progress.from_notification(n) is .Some(p) { std.sys.Stdio.eprintln("${std.text.show(p.progress)} done") }
}?
```

`listen` opens a `subscriptions/listen` stream and passes each notification to a closure until it returns `false`. The first is `notifications/subscriptions/acknowledged`, naming what the server agreed to send.

```rust
c.listen(bloody_mcp.Subscription.Filter { tools_list_changed: .Some(true) }) { n =>
    n.method != "notifications/tools/list_changed"
}?
```

## Answering input requests

A server can answer `tools/call`, `prompts/get` or `resources/read` with `input_required`, asking for elicitation, sampling or roots. The client answers through the `bloody_mcp.ClientHandler` service and retries with the answers and the server's `requestState`, up to `bloody_mcp.MAX_INPUT_ROUNDS` (10) times. Your code only sees the final result.

Declare what the client can do, and implement it in a layer:

```rust
priv layer AskUser: bloody_mcp.ClientHandler {
    fn answer(request: bloody_mcp.InputRequest) -> str fails { jsonrpc.RpcError } {
        match request.method {
            "elicitation/create" => r#"{"action":"accept","content":{"sure":true}}"#,
            "roots/list" => r#"{"roots":[{"uri":"file:///home/me/notes","name":"notes"}]}"#,
            _ => fail jsonrpc.RpcError.method_not_found_name(request.method),
        }
    }
}

let c = bloody_mcp.http.Client.new(url, info).with_capabilities(r#"{"elicitation":{},"roots":{}}"#)
provide { bloody_mcp.http.Plain, AskUser } {
    let result = c.call_tool("delete_all")?
}
```

`request.params` holds the server's request as JSON text, such as the elicitation message and schema. `bloody_mcp.ClientHandler.Refuse` answers nothing, so a server that needs input fails the call.
