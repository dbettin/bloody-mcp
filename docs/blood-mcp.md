# Compared with Blood's mcp

Blood has MCP packages of its own. With them, you write the loop that answers each request. Bloody MCP runs that loop, and you fill in a `Handler`.

<div class="versus">
<div class="versus-side">

### Blood's mcp

Works with old and new clients.

Use it when:

- Your clients still open with `initialize`. The official TypeScript and Rust SDKs do, until you [turn on 2026-07-28](testing.md#against-the-official-sdks).
- You want to write your own event loop.
- You want a core package that needs no capabilities.
- You only want packages from the Blood repository.

</div>
<div class="versus-side versus-ours">

### Bloody MCP

Does more for you, for 2026-07-28 clients only.

Use it when:

- All your clients speak 2026-07-28.
- Your HTTP server has to check bearer tokens.
- You want requests to run at the same time.
- You need completions, or an extension Blood doesn't have, such as Apps.

</div>
</div>

<p class="versus-date">Blood 0.0.28 and Bloody MCP 0.2.0, compared on December 30, 2026.</p>

## The same server in both

Both programs have one tool, `greet`, with the same arguments. This one uses Blood's packages:

```rust
namespace greet

@derive(std.Json, std.JsonSchema)
@std.Json(deny_unknown_fields)
pub struct GreetArgs {
    /// Who to greet.
    pub name: str
    pub times: u8
}

pub fn main() -> u8 needs { std.sys.Stdio } {
    try {
        let schema = mcp.Schema.parse(GreetArgs.json_schema().encode())?
        let catalog = mcp.Catalog.new(
            tools: [mcp.Tool.new("greet", "Say hello.", move schema)],
        )?
        let config = mcp.Session.Config.new("greet", "0.1.0")
        let session = mcp.Session.new(move config, move catalog)?
        let runner = mcp.stdio.Runner.new()
        while runner.next(mut session)? is .Some(event) {
            match move event {
                .CallTool(call) => {
                    let out = match try call.decode<GreetArgs>() {
                        .Ok(args) => mcp.Tool.Result.text(
                            "Hello, ${args.name}! x${args.times}",
                        ),
                        .Err(bad) => mcp.Tool.Result.error(bad.format()),
                    }
                    let _ = session.reply_tool(call.id, move out)
                }
                _ => ()
            }
        }
        0
    } catch {
        mcp.Error { message, .. } => { std.sys.Stdio.eprintln("greet: $message"); 1 }
        mcp.stdio.Error { message, .. } => { std.sys.Stdio.eprintln("greet: $message"); 1 }
    }
}
```

This one uses Bloody MCP:

```rust
namespace greet

@derive(std.Json, bloody_mcp.Args)
priv struct GreetArgs {
    /// Who to greet.
    name: str
    times: u8
}

priv layer Greet: bloody_mcp.Handler {
    fn info() -> bloody_mcp.ServerInfo {
        bloody_mcp.ServerInfo.new("greet", "0.1.0").with_tools()
    }

    fn list_tools(
        _cursor: Option<str>,
        mut _ctx: bloody_mcp.Context,
    ) -> bloody_mcp.Tool.Page fails { jsonrpc.RpcError } {
        bloody_mcp.Tool.Page {
            tools: [bloody_mcp.Tool.from_args<GreetArgs>("greet", "Say hello.")],
        }
    }

    fn call_tool(
        call: bloody_mcp.Tool.Call,
        mut _ctx: bloody_mcp.Context,
    ) -> bloody_mcp.Tool.Result fails { jsonrpc.RpcError } {
        if call.name != "greet" { fail bloody_mcp.unknown_tool(call.name) }
        let args = call.input<GreetArgs>()?
        bloody_mcp.Tool.Result.text("Hello, ${args.name}! x${args.times}")
    }
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    provide { std.tasks.PoolTasks, Greet } { bloody_mcp.stdio.serve()? }
}
```

Both servers got the same calls. ERROR marks a tool error, which the model reads and can correct.

| Call | Blood's `mcp` | Bloody MCP |
|---|---|---|
| `{"name":"Ada","times":2}` | `Hello, Ada! x2` | `Hello, Ada! x2` |
| `times` is `"two"` | ERROR ``field `times`: expected u8, found Token.Str at byte 22`` | ERROR ``Invalid arguments for tool `greet`: `times` must be an integer from 0 to 255, not a string`` |
| `times` is left out | ERROR ``field `times`: expected u8, found Token.Missing at byte 0`` | ERROR ``Invalid arguments for tool `greet`: `times` is missing`` |
| `times` is `300` | ERROR ``field `times`: expected u8, found Token.Number at byte 22`` | ERROR ``Invalid arguments for tool `greet`: `times` must be an integer from 0 to 255, not this number`` |
| An extra argument, `x` | ERROR ``field `x`: expected a known field, found Token.Str at byte 24`` | Ignores `x` and greets Ada |
| `initialize` for 2025-11-25 | Starts a session | Refuses with `-32022` |

Both turn the `///` comment into the argument's description. Blood's schema also gives the range of a `u8`, 0 to 255. Bloody MCP's gives only the minimum unless you add `@bloody_mcp.Args(maximum: 255)`.

## Feature by feature

| | Blood's packages | Bloody MCP |
|---|---|---|
| Spec versions, server | 2025-06-18, 2025-11-25 and 2026-07-28 | 2026-07-28 |
| Spec versions, client | Those, plus 2024-11-05 and 2025-03-26 | 2026-07-28 |
| Next revision | No | Two changes from 2027-03-30, in `bloody_mcp.preview` |
| Transports | stdio and Streamable HTTP | stdio and Streamable HTTP |
| Writing a server | `mcp.Session` returns events and your loop replies | You write a `Handler` layer, and other layers can wrap it |
| Several requests at once | Your loop gets one event at a time and can reply later, in any order | Runs on `std.tasks` |
| Capabilities of the core package | None | `.Clock`, `.Random`, `.Scheduler` |
| Checking arguments | `call.decode<T>()`, when you call it | `call.input<T>()`, which also checks the bounds you set |
| Elicitation | Yes, at 2026-07-28 | Yes |
| Sampling and roots, both deprecated | Left out | Yes |
| Completions | No types for them. You can answer the raw request | `Handler.complete` |
| Tokens, server | You write the check | Checks JWTs and scopes, and sends the `401` and `403` challenges |
| Signing in, client | A function for each OAuth step. Your code sends the requests | Runs the whole sign-in, refreshes tokens and can save them |
| Signing in without a user | No | Client credentials, workload identity and enterprise-managed authorization |
| DPoP | No | Yes |
| Tasks, Skills and Events | Yes | Yes. Tasks are server only |
| Apps, Server Cards, Files and Interceptors | No | Yes |

## Conformance

Each repository has test programs for the official [conformance suite](https://github.com/modelcontextprotocol/conformance). These are their results with version 0.2.0 of the suite.

| Suite | Blood's packages | Bloody MCP |
|---|---|---|
| Server, 2026-07-28 | Passes, except four scenarios that need sampling or roots | Passes |
| Server, 2025-11-25 | Passes, except four that need sampling or the older elicitation | Not supported |
| Client and OAuth, 2026-07-28 | Passes | Passes |

Blood leaves those scenarios out on purpose, and [its test program's README](https://github.com/anomalyco/blood/tree/v0.0.28/tools/mcp-conformance) lists them. [Testing](testing.md#conformance-suite) has the details for Bloody MCP.

## Security

Both use Blood's own TLS and cryptography for HTTPS. Blood calls them pre-alpha and unaudited, and says not to use them in production. Bloody MCP hasn't had an independent audit either. Read [SECURITY.md](../SECURITY.md) before you put a server on the internet.

## Using both

One program can depend on both, because the package names don't clash. Blood's client can also call a Bloody MCP server. It tries 2026-07-28 first, so there's nothing to set.
