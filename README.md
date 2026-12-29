<p align="center">
  <img src="docs/assets/hemo.png" width="170" alt="Hemo-chan, the blood drop character from Blood's website, waving">
</p>

<h1 align="center">A Bloody MCP SDK</h1>

<p align="center">
  Build <a href="https://modelcontextprotocol.io">Model Context Protocol</a> servers and clients in <a href="https://github.com/anomalyco/blood">Blood</a>.
</p>

<p align="center">
  <a href="https://github.com/dbettin/bloody-mcp/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/dbettin/bloody-mcp/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://modelcontextprotocol.io/specification/2026-07-28"><img alt="MCP 2026-07-28" src="https://img.shields.io/badge/MCP-2026--07--28-b91c1c"></a>
  <a href="https://github.com/anomalyco/blood"><img alt="Blood 0.0.26" src="https://img.shields.io/badge/Blood-0.0.26-7f1d1d"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-444"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#packages">Packages</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="#development">Development</a>
</p>

- **Servers and clients** over stdio and Streamable HTTP, with OAuth 2.1 on both sides.
- **Tested against the spec.** The [official conformance suite](docs/testing.md#conformance-suite) passes at 2026-07-28, and CI runs it with interop tests against the TypeScript SDK.
- **Fast and small.** 58,724 requests per second on four cores, against 43,105 for Rust's rmcp, in under 10 MB of memory ([benchmarks](docs/benchmarks.md)).
- **Opt-in extensions:** tasks, skills, events, apps and more, plus previews of drafts such as Server Cards, file uploads, interceptors and the 2027-03-30 revision.

Only the 2026-07-28 spec is supported. Clients that open with `initialize` by default, such as the official TypeScript and Rust ones, need [their 2026-07-28 mode](docs/testing.md#against-the-official-sdks).

## Quick start

Add the SDK and its stdio transport to your project:

```sh
blood pkg add github:dbettin/bloody-mcp --branch=main --path=pkg/bloody_mcp --name=bloody_mcp \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add jsonrpc
blood pkg add github:dbettin/bloody-mcp --branch=main --path=pkg/bloody_mcp/stdio --name=bloody_mcp.stdio \
  --caps=.Clock --caps=.Process --caps=.Random --caps=.Scheduler --caps=.Stdio
```

For HTTP and the extensions, see [Installation](docs/installation.md).

### Server

Implement `bloody_mcp.Handler` and serve it:

```rust
namespace weather

@derive(std.Json, bloody_mcp.Args)
priv struct ForecastArgs {
    /// The city to forecast.
    city: str
}

priv layer Weather: bloody_mcp.Handler {
    fn info() -> bloody_mcp.ServerInfo {
        bloody_mcp.ServerInfo {
            implementation: bloody_mcp.Implementation { name: "weather", version: "1.0.0" },
            capabilities: bloody_mcp.ServerCapabilities {}.with_tools(),
        }
    }

    fn list_tools(_cursor: Option<str>, mut _ctx: bloody_mcp.Context) -> bloody_mcp.ListToolsResult fails { jsonrpc.RpcError } {
        bloody_mcp.ListToolsResult { tools: [bloody_mcp.Tool.of<ForecastArgs>("forecast", "Gets the forecast for a city")] }
    }

    fn call_tool(params: bloody_mcp.CallToolParams, mut ctx: bloody_mcp.Context) -> bloody_mcp.CallToolResult fails { jsonrpc.RpcError } {
        match params.name {
            "forecast" => {
                let args: ForecastArgs = params.input<ForecastArgs>()?
                bloody_mcp.CallToolResult.text("Sunny in ${args.city}")
            },
            _ => fail bloody_mcp.unknown_tool(params.name),
        }
    }
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    provide { std.tasks.PoolTasks, Weather } { bloody_mcp.stdio.serve()? }
}
```

`bloody_mcp.Args` writes the tool's input schema from `ForecastArgs`. To serve the same handler over HTTP, see [Serving](docs/http.md#serving).

### Client

Start a server and call its tool:

```rust
let info = bloody_mcp.Implementation { name: "my-client", version: "1.0.0" }
provide { bloody_mcp.ClientHandler.Refuse } {
    let forecast: str = bloody_mcp.stdio.with_client(std.sys.command("/path/to/server"), info) { c =>
        c.call_tool("forecast", r#"{"city":"Oslo"}"#)?.text_content()
    }?
}
```

## Packages

| Package | What it has |
|---|---|
| [`bloody_mcp`](pkg/bloody_mcp) | Protocol types, `bloody_mcp.Handler` for servers and `bloody_mcp.Client` for clients |
| [`bloody_mcp.stdio`](pkg/bloody_mcp/stdio) | The stdio transport |
| [`bloody_mcp.http`](pkg/bloody_mcp/http) | Streamable HTTP server and client, OAuth and the authorization extensions |
| [`bloody_mcp.ext.tasks`](pkg/bloody_mcp/ext/tasks) | Tool calls that finish later |
| [`bloody_mcp.ext.skills`](pkg/bloody_mcp/ext/skills) | Skill folders a server offers to the client's model |
| [`bloody_mcp.ext.events`](pkg/bloody_mcp/ext/events) | Events by polling, push stream or webhook |
| [`bloody_mcp.ext.apps`](pkg/bloody_mcp/ext/apps) | Tools with a user interface |
| [`bloody_mcp.ext.cards`](pkg/bloody_mcp/ext/cards) | Server Cards and the AI Catalog, served and discovered |
| [`bloody_mcp.ext.files`](pkg/bloody_mcp/ext/files) | Files sent inline with a tool call, and download targets |
| [`bloody_mcp.ext.interceptors`](pkg/bloody_mcp/ext/interceptors) | Validators, mutators and sinks that check or change messages |
| [`bloody_mcp.preview`](pkg/bloody_mcp/preview) | The draft 2027-03-30 revision: typed tool results and version tags |

## Documentation

| Guide | What it covers |
|---|---|
| [Installation](docs/installation.md) | Every package, with the capabilities it needs |
| [Servers](docs/servers.md) | Tools, resources, prompts, progress, and asking the client for input |
| [Clients](docs/clients.md) | Calling servers, subscriptions, and answering input requests |
| [HTTP and authorization](docs/http.md) | Serving on every core, allowed hosts and origins, and OAuth |
| [Extensions](docs/extensions.md) | Tasks, skills, events, apps, the authorization extensions and the draft previews |
| [Testing](docs/testing.md) | Unit tests, conformance results and interop |
| [Benchmarks](docs/benchmarks.md) | Speed and memory next to the TypeScript and Rust SDKs |

## Development

With Blood 0.0.26 and Clang 16 or later:

```sh
blood test
blood build demo_server.main -o /tmp/demo-server
/tmp/demo-server --http 8000
```

`node site/build.mjs && node site/serve.mjs` builds and serves the docs as a website. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). This is a community project, not affiliated with the Blood language project. Hemo-chan is from [Blood's website](https://github.com/anomalyco/blood), © 2026 Anomaly, [MIT](docs/assets/LICENSE).
