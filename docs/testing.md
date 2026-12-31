# Testing

## Unit tests

`bloody_mcp.handle` answers one JSON-RPC message, so a server can be tested without a transport:

```rust
test "add sums its arguments" {
    let request: str = r#"{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"add","arguments":{"a":40,"b":2},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}"#
    provide { Notes } {
        let out = std.bytes.Bytes.new()
        let _ = bloody_mcp.handle(std.bytes.of_str(request), mut out)
        assert out.to_str()?.contains("\"text\":\"42\"")
    }
}
```

For HTTP, `bloody_mcp.http.answer(body, headers, options)` returns the status, content type and body the endpoint would send.

For a client, implement `bloody_mcp.Transport` (`send` and `receive`) over a list of canned replies. `pkg/bloody_mcp/client_tests.blood` does this.

`bloody_mcp.audit_tools(tools)` lists what breaks the spec's rules for a tool list:

- bad or repeated names
- schemas or `meta` that aren't JSON objects

`bloody_mcp.http.audit_tools` also checks `x-mcp-header` annotations. A server without `bloody_mcp.http` uses `bloody_mcp.audit_tools`. Put one in a test over your handler's tools:

```rust
test "our tools pass the audit" {
    provide { Notes } {
        let ctx = bloody_mcp.Context.new()
        defer ctx.close()
        assert bloody_mcp.http.audit_tools(bloody_mcp.Handler.list_tools(.None, mut ctx)?.tools).is_empty()
    }
}
```

Run everything with `blood test`.

## Conformance suite

The official [conformance suite](https://github.com/modelcontextprotocol/conformance) checks servers and clients against the spec. This repository has a server and a client for it:

```sh
blood build conformance_server.main -o /tmp/conformance-server
/tmp/conformance-server --http 8765 &
npx @modelcontextprotocol/conformance server --url http://localhost:8765/mcp

blood build conformance_client.main -o /tmp/conformance-client
npx @modelcontextprotocol/conformance client --command /tmp/conformance-client --scenario tools_call
```

At 2026-07-28 the server passes all 120 checks. The client passes all 33 client scenarios, 395 checks:

- `tools_call`, `request-metadata`, `sep-2322-client-request-state`, `http-standard-headers`, `http-custom-headers`, `http-invalid-tool-headers`, `json-schema-ref-no-deref` and `json-schema-2020-12-preservation`;
- the 25 `auth/*` scenarios: metadata discovery, client ID metadata documents, scopes and step-up, the three token endpoint auth methods, pre-registration, `offline_access`, switching authorization servers, and refusing a mismatched resource, issuer or `iss`.

The extension scenarios aren't part of 2026-07-28, so CI runs them one by one after the core suite. All of them pass:

- 13 server scenarios for tasks and skills
- 10 client scenarios for skills, client credentials, workload identity, enterprise-managed authorization and DPoP

The events scenarios exist only in an unreleased build of the suite (conformance pull request #541). Build that branch and run these scenarios the same way:

- `events-discovery`, `events-poll`, `events-push`, `events-webhook` and `events-webhook-delivery`
- the four `events-client-*` scenarios

All nine pass.

## Against the official SDKs

`bash interop/run.sh` tests interop with the official TypeScript SDK (`@modelcontextprotocol/client` and `@modelcontextprotocol/server` 2.6.0, pinned in `interop/package.json`). CI runs it after the conformance suite. It needs `blood` and Node 22 on `PATH`.

The script:

1. Builds the Blood binaries.
2. Installs the SDK with `npm ci`.
3. Runs `node --test` in both directions.

The tests pair these clients and servers:

- The TypeScript client, in `auto` mode and pinned to 2026-07-28, runs against the demo server over stdio and HTTP. It covers discover, tools, a tool error, resources, prompts, progress and `subscriptions/listen`.
- The TypeScript client's `SkillsClient` runs against the conformance server.
- `stdio_client` and `http_client` run against `interop/ts-server.mjs`. That TypeScript server has tools, a resource, a prompt and a tool that requests elicitation.

The TypeScript client starts with `initialize` unless told otherwise, so set `versionNegotiation: { mode: 'auto' }`. In rmcp (3.17.0), which works with the demo server too, set `ClientLifecycleMode::Discover`.

## Installing

`bash scripts/check-http.sh` runs the demo server on one thread and checks that:

- a slow tool call doesn't hold up other requests
- progress arrives while a tool runs
- hanging up cancels a call
- a checked header sent twice is refused

CI runs it.

`bash scripts/check-install.sh` runs these steps:

1. Makes a new project.
2. Runs the `blood pkg add` commands from the README and [Installation](installation.md) against the current commit.
3. Checks the README's server over stdio and HTTP, and an HTTP client, in that project.

Inside this repository's workspace Blood doesn't check the capabilities packages grant each other, so this is the test that catches a missing one. CI runs it.
