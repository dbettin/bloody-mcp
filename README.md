# A Bloody MCP SDK

<p align="center">
  <strong>A <a href="https://modelcontextprotocol.io">Model Context Protocol</a> SDK for <a href="https://github.com/anomalyco/blood">Blood</a>.</strong><br>
  Servers and clients for the 2026-07-28 spec, over stdio and Streamable HTTP.
</p>

<p align="center">
  <a href="https://github.com/dbettin/blood-mcp-sdk/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/dbettin/blood-mcp-sdk/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://modelcontextprotocol.io/specification/2026-07-28"><img alt="MCP 2026-07-28" src="https://img.shields.io/badge/MCP-2026--07--28-b91c1c"></a>
  <a href="https://github.com/anomalyco/blood"><img alt="Blood 0.0.21" src="https://img.shields.io/badge/Blood-0.0.21-7f1d1d"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-444"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/servers.md">Servers</a> ·
  <a href="docs/clients.md">Clients</a> ·
  <a href="docs/http.md">HTTP</a> ·
  <a href="docs/extensions.md">Extensions</a> ·
  <a href="docs/testing.md">Testing</a> ·
  <a href="docs/benchmarks.md">Benchmarks</a>
</p>

Bloody MCP follows the design of the official [TypeScript](https://github.com/modelcontextprotocol/typescript-sdk), [C#](https://github.com/modelcontextprotocol/csharp-sdk) and [Rust](https://github.com/modelcontextprotocol/rust-sdk) SDKs. It is a community project, not affiliated with the Blood language project.

## Why use it

- **The whole spec, tested.** Every check in the official conformance suite passes, for servers and clients, including all 25 authorization scenarios.
- **Fast and small.** On the four cores of the test machine it answers more requests than Rust's rmcp, and about twice as many with handlers on the server threads. It stays under 10 MB of memory. See [Benchmarks](docs/benchmarks.md).
- **Authorization built in.** OAuth 2.1 with PKCE for clients, bearer tokens and protected resource metadata for servers.
- **Extensions when you want them.** Tasks, skills, events, client credentials, workload identity, enterprise-managed authorization and DPoP, in an opt-in package.

| Throughput, 32 connections | req/s |
|---|---:|
| Bloody MCP, 4 threads, handlers on the server threads | 94,926 |
| Bloody MCP, 4 threads | 58,724 |
| Bloody MCP, 1 server thread | 52,889 |
| Rust rmcp 3.17.0 | 43,105 |
| TypeScript SDK 2.6.0 | 2,021 |

## Packages

| Package | What it has |
|---|---|
| `mcp` | Protocol types, servers (`mcp.Handler`) and clients (`mcp.Client`), with no transport. |
| `mcp.stdio` | stdio: `mcp.stdio.serve` for a server a client starts, and `mcp.stdio.with_client` to start one. |
| `mcp.http` | Streamable HTTP: `serve`, `serve_parallel` and `mcp.http.Client`, with OAuth on both sides. |
| `mcp.ext.tasks`, `mcp.ext.skills`, `mcp.ext.events`, `mcp.ext.apps` | Opt-in extensions, one package each. The authorization extensions live in `mcp.http`. |

Only 2026-07-28 is supported. There is no `initialize` handshake: every request carries its protocol version, client capabilities and client info in `_meta`. Requests at older versions get Unsupported protocol version (`-32022`).

## Installation

Blood has no package registry; packages install from Git.

```sh
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp --name=mcp \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add jsonrpc
```

Handlers name `jsonrpc.RpcError`, which is why `jsonrpc` is there too. For stdio, add `mcp.stdio`, the one package that reads stdin and starts processes:

```sh
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/stdio --name=mcp.stdio \
  --caps=.Clock --caps=.Process --caps=.Random --caps=.Scheduler --caps=.Stdio
```

For HTTP, add `mcp.http`. The first time, `blood pkg add` stops and prints the `grants` that Blood's `http` package needs. Paste them into `package.blood` and run the same command again:

```sh
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/http --name=mcp.http \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

The grants go inside `Package { ... }`, next to `deps`:

```rust
grants: [
    Grant { via: ["mcp.http", "http"], caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    Grant { via: ["mcp.http", "http", "schedule"], caps: [.Clock] }
    Grant { via: ["mcp.http", "tls"], caps: [.Fs] }
    Grant { via: ["mcp.http", "http", "tls.io"], caps: [.Fs, .Net] }
]
```

Each extension is its own package, so add only the ones you use. Events works over HTTP and needs `mcp.http`; the others need only `mcp`:

```sh
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/ext/tasks --name=mcp.ext.tasks \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/ext/skills --name=mcp.ext.skills \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/ext/apps --name=mcp.ext.apps \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add github:dbettin/blood-mcp-sdk --branch=main --path=pkg/mcp/ext/events --name=mcp.ext.events \
  --caps=.Clock --caps=.Fs --caps=.Net --caps=.Process --caps=.Random --caps=.Scheduler
```

## Quick start

### A server

A server is a layer implementing the `mcp.Handler` service. Override the methods for the features you offer and list them in `capabilities`.

```rust
namespace weather

@derive(std.Json, mcp.Args)
priv struct ForecastArgs {
    /// The city to forecast.
    city: str
}

priv layer Weather: mcp.Handler {
    fn info() -> mcp.ServerInfo {
        mcp.ServerInfo {
            implementation: mcp.Implementation { name: "weather", version: "1.0.0" },
            capabilities: mcp.ServerCapabilities {}.with_tools(),
        }
    }

    fn list_tools(_cursor: Option<str>) -> mcp.ListToolsResult fails { jsonrpc.RpcError } {
        mcp.ListToolsResult { tools: [mcp.Tool.of<ForecastArgs>("forecast", "Gets the forecast for a city")] }
    }

    fn call_tool(params: mcp.CallToolParams, mut ctx: mcp.Context) -> mcp.CallToolResult fails { jsonrpc.RpcError } {
        match params.name {
            "forecast" => {
                let args: ForecastArgs = params.input<ForecastArgs>()?
                mcp.CallToolResult.text("Sunny in ${args.city}")
            },
            _ => fail mcp.unknown_tool(params.name),
        }
    }
}

pub fn main() -> u8 needs { std.sys.Stdio } {
    try {
        provide { std.tasks.PoolTasks, Weather } { mcp.stdio.serve()? }
        0
    } catch {
        std.sys.IoError { kind, path } => {
            std.sys.Stdio.eprintln("weather: ${std.text.show(std.sys.IoError { kind, path })}")
            1
        },
    }
}
```

`mcp.Args` writes the tool's input schema from `ForecastArgs`, and `params.input` answers bad arguments with a tool error the model can read ([Tool arguments](docs/servers.md#tool-arguments)).

To serve the same layer over HTTP, call `mcp.http.serve`. It listens on loopback at `http://127.0.0.1:8000/mcp`; `mcp.http.serve_parallel` uses every core ([HTTP](docs/http.md)).

```rust
pub fn main() -> u8 needs { std.sys.Stdio, std.sys.Net, std.sys.Poll, std.sys.Clock, std.sys.Random, mcp.http.Hooks } {
    try {
        provide { std.tasks.PoolTasks, Weather } { mcp.http.serve(8000)? }
        0
    } catch {
        std.sys.IoError { kind, path } => {
            std.sys.Stdio.eprintln("weather: ${std.text.show(std.sys.IoError { kind, path })}")
            1
        },
        _ => 1,
    }
}
```

### A client

```rust
let info = mcp.Implementation { name: "my-client", version: "1.0.0" }
provide { mcp.ClientHandler.Refuse } {
    let text: str = mcp.stdio.with_client(std.sys.command("/path/to/server"), info) { c =>
        let result = c.call_tool("forecast", r#"{"city":"Oslo"}"#)?
        result.text_content()
    }?
}
```

Over HTTP:

```rust
let c = mcp.http.Client.new("http://127.0.0.1:8000/mcp", info)
provide { mcp.http.Plain, mcp.ClientHandler.Refuse } {
    let result = c.call_tool("forecast", r#"{"city":"Oslo"}"#)?
    std.sys.Stdio.println(result.text_content())
}
```

## Documentation

- [Servers](docs/servers.md): tools, resources, prompts, completions, progress, logging, change notifications, and asking the client for input.
- [Clients](docs/clients.md): calling servers, progress, subscriptions, and answering input requests.
- [HTTP and authorization](docs/http.md): the Streamable HTTP transport, headers, origins, multi-core serving, and OAuth for servers and clients.
- [Extensions](docs/extensions.md): tasks, skills, events, client credentials, workload identity, enterprise-managed authorization and DPoP, all opt-in and unofficial.
- [Testing](docs/testing.md): unit tests, the conformance suite and the official SDKs.
- [Benchmarks](docs/benchmarks.md): throughput, latency and memory next to the TypeScript and Rust SDKs.

The same pages build into a website with a page for sending requests to the demo server: `node site/build.mjs && node site/serve.mjs`.

## Conformance

Checked with the official [conformance suite](https://github.com/modelcontextprotocol/conformance) at 2026-07-28:

| Suite | Result |
|---|---|
| Server | all 120 checks pass |
| Client | all 33 scenarios pass: 8 protocol and 25 `auth/*` |
| Extensions | all 13 server and 10 client scenarios pass |
| Events (draft suite, conformance #541) | all 9 scenarios pass |

CI also runs 48 interop tests against the official TypeScript SDK 2.6.0, in both directions over stdio and HTTP, and the demo server works with the Rust client (rmcp 3.17.0). Both official clients open with `initialize` by default, so they need their 2026-07-28 mode: `versionNegotiation: { mode: 'auto' }` in TypeScript, `ClientLifecycleMode::Discover` in rmcp.

## Development

Install Blood 0.0.21 (it needs Clang 16+), then:

```sh
blood test
blood build demo_server.main -o /tmp/demo-server
/tmp/demo-server --http 8000
```

## License

[MIT](LICENSE)
