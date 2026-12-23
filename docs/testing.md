# Testing

## Unit tests

`mcp.handle` answers one JSON-RPC message, so a server can be tested without a transport:

```rust
test "add sums its arguments" {
    provide { Notes } {
        let out: std.bytes.Bytes = std.bytes.Bytes.new()
        let _ = mcp.handle(request, mut out)
        assert out.to_str()?.contains("\"text\":\"42\"")
    }
}
```

For HTTP, `mcp.http.answer(body, headers, options)` returns the status, content type and body the endpoint would send. For a client, implement `mcp.Transport` (`send` and `receive`) over a list of canned replies; `mcp/client_tests.blood` does this.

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

The extension scenarios aren't part of 2026-07-28, so CI runs them one by one after the core suite. All of them pass: 13 server scenarios for tasks and skills, and 10 client scenarios for skills, client credentials, workload identity, enterprise-managed authorization and DPoP.

The events scenarios exist only in an unreleased build of the suite (conformance pull request #541). Build that branch and run `events-discovery`, `events-poll`, `events-push`, `events-webhook`, `events-webhook-delivery` and the four `events-client-*` scenarios the same way; all nine pass.

## Against the official SDKs

The demo server works with the official TypeScript client (`@modelcontextprotocol/client` 2.6.0) and Rust client (rmcp 3.17.0) over stdio and HTTP. Both start with `initialize` unless told otherwise, so set `versionNegotiation: { mode: 'auto' }` in TypeScript or `ClientLifecycleMode::Discover` in rmcp.
