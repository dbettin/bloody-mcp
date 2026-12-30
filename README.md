<p align="center">
  <img src="docs/assets/hemo.png" width="170" alt="Hemo-chan, the blood drop character from Blood's website, waving">
</p>

<h1 align="center">A Bloody MCP SDK</h1>

<p align="center">
  Build <a href="https://modelcontextprotocol.io">Model Context Protocol</a> servers and clients in <a href="https://github.com/anomalyco/blood">Blood</a>.
</p>

<p align="center">
  <a href="https://github.com/dbettin/bloody-mcp/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/dbettin/bloody-mcp/actions/workflows/ci.yml/badge.svg"></a>
  <a href="docs/installation.md"><img alt="Version 0.1.0" src="https://img.shields.io/badge/version-0.1.0-dc2626"></a>
  <a href="https://modelcontextprotocol.io/specification/2026-07-28"><img alt="MCP 2026-07-28" src="https://img.shields.io/badge/MCP-2026--07--28-b91c1c"></a>
  <a href="https://github.com/anomalyco/blood"><img alt="Blood 0.0.27" src="https://img.shields.io/badge/Blood-0.0.27-7f1d1d"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-444"></a>
</p>

MCP lets AI apps call tools and read data that your program provides. With this SDK you write that program in Blood and serve it over stdio or HTTP. You can also write the client that calls it. OAuth 2.1 works on both sides.

The SDK passes the [official conformance suite](docs/testing.md#conformance-suite) for the 2026-07-28 spec, and CI runs it on every push along with calls to and from the TypeScript SDK. On four cores the server handled 58,724 requests per second in under 10 MB of memory ([benchmarks](docs/benchmarks.md)).

It supports the 2026-07-28 spec and no older one. Some clients still open with the old `initialize` request by default, including the official TypeScript and Rust ones. Turn on [their 2026-07-28 mode](docs/testing.md#against-the-official-sdks) to connect.

## Install

You need Blood 0.0.27 and Clang 16 or later. In your project, add the core package and the stdio transport:

```sh
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp --name=bloody_mcp \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add jsonrpc
blood pkg add github:dbettin/bloody-mcp@v0.1.0 --path=pkg/bloody_mcp/stdio --name=bloody_mcp.stdio \
  --caps=.Clock --caps=.Process --caps=.Random --caps=.Scheduler --caps=.Stdio
```

Each `--caps` flag names something the package may use, such as the clock, and Blood refuses the rest. [Installation](docs/installation.md) has the commands for HTTP and the extensions.

## Quick start

### Server

A server is a `layer`, Blood's word for an implementation you plug in when the program starts. This one has a single tool:

```rust
namespace weather

@derive(std.Json, bloody_mcp.Args)
priv struct ForecastArgs {
    /// The city to forecast.
    city: str
}

priv layer Weather: bloody_mcp.Handler {
    fn info() -> bloody_mcp.ServerInfo {
        bloody_mcp.ServerInfo.new("weather", "1.0.0").with_tools()
    }

    fn list_tools(_cursor: Option<str>, mut _ctx: bloody_mcp.Context) -> bloody_mcp.Tool.Page fails { jsonrpc.RpcError } {
        bloody_mcp.Tool.Page { tools: [bloody_mcp.Tool.from_args<ForecastArgs>("forecast", "Gets the forecast for a city")] }
    }

    fn call_tool(call: bloody_mcp.Tool.Call, mut ctx: bloody_mcp.Context) -> bloody_mcp.Tool.Result fails { jsonrpc.RpcError } {
        match call.name {
            "forecast" => {
                let args = call.input<ForecastArgs>()?
                bloody_mcp.Tool.Result.text("Sunny in ${args.city}")
            },
            _ => fail bloody_mcp.unknown_tool(call.name),
        }
    }
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    provide { std.tasks.PoolTasks, Weather } { bloody_mcp.stdio.serve()? }
}
```

`bloody_mcp.Args` writes the tool's JSON Schema from the struct, and `call.input` checks each call against it. The same `Weather` layer also runs [over HTTP](docs/http.md#serving). To add access checks or logging, [wrap it in another layer](docs/servers.md#wrapping-a-server).

### Client

A client can start that server as a child process and call the tool:

```rust
let info = bloody_mcp.Implementation { name: "my-client", version: "1.0.0" }
provide { bloody_mcp.ClientHandler.Refuse } {
    let forecast: str = bloody_mcp.stdio.with_client(std.sys.command("/path/to/server"), info) { c =>
        c.call_tool("forecast", r#"{"city":"Oslo"}"#)?.text_content()
    }?
}
```

## Examples

The [Blood docs site](https://blood-docs.exe.xyz) runs its MCP server on this SDK, at `https://blood-docs.exe.xyz/mcp`. An agent connected to it can search the docs and run Blood programs. [Connect your agent](https://blood-docs.exe.xyz/mcp.html) to try it, or read [the server's source](https://github.com/dbettin/blood-docs/blob/main/apps/docsmcp/sdk.blood). It has nine tools, serves each docs page as a resource, and shows how to run MCP next to a website's own pages.

This repository has smaller ones to copy from:

| Example | What it shows |
|---|---|
| [`demo-server`](examples/demo-server) | A server with tools, resources and a prompt, over stdio or HTTP |
| [`stdio-client`](examples/stdio-client) | A client that starts a server and calls its tools |
| [`http-client`](examples/http-client) | A client for a server on your own machine, over plain HTTP |

## Packages

You add only the packages you use. The `ext` packages follow MCP extensions that are still drafts, so they may change.

| Package | What it does |
|---|---|
| [`bloody_mcp`](pkg/bloody_mcp) | Has the protocol types, `Handler` for servers and `Client` for clients |
| [`bloody_mcp.stdio`](pkg/bloody_mcp/stdio) | Runs a server or client over stdin and stdout |
| [`bloody_mcp.http`](pkg/bloody_mcp/http) | Runs them over Streamable HTTP, with OAuth |
| [`bloody_mcp.ext.tasks`](pkg/bloody_mcp/ext/tasks) | Lets a tool call finish later |
| [`bloody_mcp.ext.skills`](pkg/bloody_mcp/ext/skills) | Offers skill folders to the client's model |
| [`bloody_mcp.ext.events`](pkg/bloody_mcp/ext/events) | Sends events by polling, stream or webhook |
| [`bloody_mcp.ext.apps`](pkg/bloody_mcp/ext/apps) | Gives a tool a user interface |
| [`bloody_mcp.ext.cards`](pkg/bloody_mcp/ext/cards) | Publishes and finds Server Cards |
| [`bloody_mcp.ext.files`](pkg/bloody_mcp/ext/files) | Takes files in tool calls and offers downloads |
| [`bloody_mcp.ext.interceptors`](pkg/bloody_mcp/ext/interceptors) | Checks or changes messages on their way through |
| [`bloody_mcp.preview`](pkg/bloody_mcp/preview) | Serves the draft 2027-03-30 revision next to the current one |

## Guides

- [Servers](docs/servers.md): tools, resources, prompts, asking for input, and wrapping layers
- [Clients](docs/clients.md): calls, subscriptions and signing in
- [HTTP and authorization](docs/http.md): deploying a server and checking tokens
- [Extensions](docs/extensions.md): every `ext` package, with examples
- [Testing](docs/testing.md): testing your handler, and how this SDK is tested

## Contributing

Run `blood test` from the repository root. To try your changes, build and start the demo server:

```sh
blood build demo_server.main -o /tmp/demo-server
/tmp/demo-server --http 8000
```

Report security problems by email, as described in [SECURITY.md](SECURITY.md). Blood's own TLS and cryptography are pre-alpha and unaudited, so read that page before you put a server on the internet.

## License

A Bloody MCP SDK is released under the [MIT License](LICENSE).

Hemo-chan, the blood drop at the top, comes from [Blood's website](https://github.com/anomalyco/blood) and is used under [its MIT License](docs/assets/LICENSE).

---

<p align="center">
  <sub>Made by <a href="https://github.com/dbettin">Dave Bettin</a>. A community project, not affiliated with the Blood language project.</sub>
</p>
