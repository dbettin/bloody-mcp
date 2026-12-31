<p align="center">
  <a href="https://blooddocs.dev">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/hemo-json-rpc.png">
      <img src="docs/assets/hemo-json-rpc.webp" width="500" alt="Hemo-chan, a character from Blood's website, with a speech bubble in JSON-RPC: Read the Blood docs!">
    </picture>
  </a>
</p>

<h1 align="center"><img src="docs/assets/logo.svg" height="44" alt=""> A Bloody MCP SDK</h1>

<p align="center">
  Build <a href="https://modelcontextprotocol.io">Model Context Protocol</a> servers and clients in <a href="https://github.com/anomalyco/blood">Blood</a>.
</p>

<p align="center">
  <a href="https://github.com/dbettin/bloody-mcp/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/dbettin/bloody-mcp/actions/workflows/ci.yml/badge.svg"></a>
  <a href="docs/installation.md"><img alt="Version 0.2.0" src="https://img.shields.io/badge/version-0.2.0-dc2626"></a>
  <a href="https://modelcontextprotocol.io/specification/2026-07-28"><img alt="MCP 2026-07-28" src="https://img.shields.io/badge/MCP-2026--07--28-b91c1c"></a>
  <a href="https://github.com/anomalyco/blood"><img alt="Blood 0.0.28" src="https://img.shields.io/badge/Blood-0.0.28-7f1d1d"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-444"></a>
  <a href="https://lab.blooddocs.dev/#z=nVXhbts2EP6vpzgwASZ1Cu24XdsJdbLOaLYW3VokwfZjK1RaoiO2Ek8jT3YNQe_UZ9iTDaTtWnJStJ1-CBLJu-_TffedRiO4LiT806jsPVgShr6zsJKCCmnASrOUhvsTL8UcCmFBI1jKlY7BIrythNJvoRbWShuMRqAIaIVAiCVkoiwtCJ1DbZQmC1RIeHH16veTy9czMNI2JVke_JRLo5YytJTzFxZ1DPMSMV-nVVbzp-bGRkFt1BIsmSYjuEAjM2EJ2gAAYDTafECmaA2EsNhuc7_rVhMXGXTBtwJd44UojNSFVAQtZLK0qrEJqIcPoAs2R0uxlgb-3JQr6ef7Vei8lGbLcqFB6QWGEZyc9U9d-QI_1wvcHnTXnftcy1XItsKwGNgpH_Mxi_hKUZG6etsw8im6YAdZKkvbrTRrjEWTwKuaFOonlsxZDFVDkGb0YcB8hprkBzqkeo1Y8tfiRsJCqNJCC-8salNn_LLOnhmDBrq7P2Ifud92l2eWwF-DxbtiFwarVJgb-2Qn_lnIdkK7Wvwit921W3QPILz8LIq_AaAv-lnICNPFp3eHNEO9lIYsuBCYbXriEOLN_rU7kMR5wksSuqfkFpOZKMv_oculN9PXKVMJygpPhGtRHYqyrytMP4fDHY-QXTVar0FpOG59NqXrhnoSRefcCdAdluegqg6nvSVRKQmcIjCFXvKhPNH5F5UdED5uXUa-dTLcgx9hBD_A93B_0sG_Hy9YNMjXDWmnjqircB-k0e81rvReUl_T6HYD7CZGhtoS_Pbs-qmfSzAFc8RYWkkSLGmZQl5hLstsI3ZtkDDDcrR7-EMaq1CzhE3Gk4cn40cnk8cs_mxYViqpaSZqMVelIiUtS9quY0dBUDdz15BugIcRaClz1zluNtq15VeUK4TuU0ft1p_jsKGcTJs5P-0Z2Ryxlm2b0FHlY8cxZ8lpzCpJBeYsYd7-IxfMYlYLIypHjrn6saRnbybMTVNJTX7bWzphL5Wdo2ZdzI7iL8NOvhr2wPAH2Fu7J5PTPfAbf68NLlUuod39DAaWc9PIITqzbKo1bHhXRWwIpr7O8zVJy3_2dzf1o1tnU5j2m7Dw_5qQHbvcx663uo5tpgg2NAwfCMxXRpFMsfHmwIY4YWrJhBGcnwNj3d-a9Uy27-X_AA&n=Weather&deps=bloody_mcp&run" title="Run the quick start's weather server in the Blood Lab"><img alt="Lab results" src="https://blooddocs.dev/assets/lab-badge.svg"></a>
  <a href="https://bloodroot.blooddocs.dev"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/dbettin/blood-root/main/docs/assets/made-with-bloodroot-dark.svg"><img src="https://raw.githubusercontent.com/dbettin/blood-root/main/docs/assets/made-with-bloodroot.svg" height="32" alt="Made with Bloodroot"></picture></a>
</p>

<p align="center">
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody.html"><b>API docs</b></a> ·
  <a href="#guides"><b>Guides</b></a> ·
  <a href="#examples"><b>Examples</b></a>
</p>

MCP lets AI apps call tools and read data that your program provides. This SDK passes the [official conformance suite](docs/testing.md#conformance-suite) and served 54,604 requests per second on four vCPUs, in under 5 MB of memory ([benchmarks](docs/benchmarks.md)).

## Quick start

You need Blood 0.0.28 and Clang 16 or later. Create a project and add the SDK:

```sh
blood new weather && cd weather
blood pkg add github:dbettin/bloody-mcp@v0.3.0 --path=pkg/bloody --name=bloody \
  --caps=.Clock --caps=.Random --caps=.Scheduler
blood pkg add jsonrpc
blood pkg add github:dbettin/bloody-mcp@v0.3.0 --path=pkg/bloody/stdio --name=bloody.stdio \
  --caps=.Clock --caps=.Process --caps=.Random --caps=.Scheduler --caps=.Stdio
```

Put a server with two tools in `main.blood`:

```rust
namespace weather

@derive(std.Json, bloody.Args)
priv struct Forecast {
    /// The city to forecast.
    city: str
}

@derive(std.Json, bloody.Args)
priv struct ToFahrenheit { celsius: i64 }

priv layer Weather: bloody.Handler {
    fn info() -> bloody.ServerInfo {
        bloody.ServerInfo.new("weather", "1.0.0").with_tools()
    }

    fn list_tools(_cursor: Option<str>, mut _ctx: bloody.Context) -> bloody.Tool.Page fails { jsonrpc.RpcError } {
        bloody.Tool.Page {
            tools: [
                bloody.Tool.from_args<Forecast>("forecast", "Gets the forecast for a city"),
                bloody.Tool.from_args<ToFahrenheit>("to_fahrenheit", "Converts from Celsius"),
            ],
        }
    }

    fn call_tool(call: bloody.Tool.Call, mut _ctx: bloody.Context) -> bloody.Tool.Result fails { jsonrpc.RpcError } {
        match call.name {
            "forecast" => bloody.Tool.Result.text("Sunny in ${call.input<Forecast>()?.city}"),
            "to_fahrenheit" => {
                let args = call.input<ToFahrenheit>()?
                bloody.Tool.Result.text("${args.celsius * 9 / 5 + 32} °F")
            },
            _ => fail bloody.unknown_tool(call.name),
        }
    }
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    provide { std.tasks.PoolTasks, Weather } { bloody.stdio.serve()? }
}
```

Build it, then add `weather` to your agent as a stdio server:

```sh
blood build weather.main -o weather
```

To add a tool:

1. Write a struct for its arguments.
2. List the tool in `list_tools`.
3. Handle its name in `call_tool`.

`bloody.Args` turns the struct into the tool's JSON Schema, and `call.input` checks each call against it. The same `Weather` layer also runs [over HTTP](docs/http.md#serving).

> [!NOTE]
> The SDK supports the 2026-07-28 spec and no older one. Some clients still open with the old `initialize` request, including the official TypeScript and Rust SDKs until you turn on [their 2026-07-28 mode](docs/testing.md#against-the-official-sdks).

## API docs

Each package has a reference page with every type and function, built by [Bloodroot](https://bloodroot.blooddocs.dev). [Installation](docs/installation.md) has the command that adds each one. The `ext` packages follow MCP extensions that are still drafts, so they may change.

| Package | What it has |
|---|---|
| [`bloody`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody.html) | The protocol types, `Handler` for servers and `Client` for clients |
| [`bloody.stdio`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/stdio.html) | Servers and clients over stdin and stdout |
| [`bloody.http`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/http.html) | Servers and clients over Streamable HTTP, with OAuth 2.1 |
| [`bloody.ext.tasks`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/ext/tasks.html) | Tool calls that finish later |
| [`bloody.ext.skills`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/ext/skills.html) | Skill folders for the client's model |
| [`bloody.ext.events`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/ext/events.html) | Events by polling, stream or webhook |
| [`bloody.ext.apps`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/ext/apps.html) | Tools with a user interface |
| [`bloody.ext.cards`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/ext/cards.html) | Server Cards, which describe a server to clients |
| [`bloody.ext.files`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/ext/files.html) | Files in tool calls, and downloads |
| [`bloody.ext.interceptors`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/ext/interceptors.html) | Checks and changes to messages on their way through |
| [`bloody.preview`](https://vials.blooddocs.dev/gh/dbettin/bloody-mcp/pkg/bloody/preview.html) | The draft 2027-03-30 revision, next to the current one |

## Guides

- [Servers](docs/servers.md): tools, resources, prompts, and asking the user for input
- [Clients](docs/clients.md): calling a server, subscriptions and signing in
- [HTTP and authorization](docs/http.md): deploying a server and checking tokens
- [Extensions](docs/extensions.md): the `ext` packages, with examples
- [Testing](docs/testing.md): testing your handler, and how this SDK is tested

## Examples

The [Blood docs](https://blooddocs.dev/mcp.html) run their MCP server on this SDK. Connect an agent to `https://blooddocs.dev/mcp` to try it, or read [its source](https://github.com/dbettin/blood-docs/blob/main/apps/docsmcp/sdk.blood).

| Example | What it shows |
|---|---|
| [`demo-server`](examples/demo-server) | Tools, resources and a prompt, over stdio or HTTP |
| [`stdio-client`](examples/stdio-client) | A client that starts a server and calls its tools |
| [`http-client`](examples/http-client) | A client for a server on your own machine |

## Contributing

Run `blood test` from the repository root. Report security problems by email, as [SECURITY.md](SECURITY.md) describes. Blood's own TLS and cryptography are pre-alpha and unaudited, so read that page before you put a server on the internet.

## License

A Bloody MCP SDK is released under the [MIT License](LICENSE).

Hemo-chan, at the top, is a character from [Blood's website](https://github.com/anomalyco/blood) and is used under [its MIT License](docs/assets/LICENSE).

---

<p align="center">
  <sub>Made by <a href="https://github.com/dbettin">Dave Bettin</a>. Not affiliated with the Blood language project.<br>Model Context Protocol® and MCP™ and the MCP logo are trademarks of LF Projects, LLC. Bloody MCP is not affiliated with or endorsed by LF Projects.</sub>
</p>
